// Deterministic comment-stripped, whitespace-normalized Phase I -> Phase II Delta Efficiency (codeDelta).
// String literals (including template strings and regex literals) retain their exact
// bytes so cramming code into string literals cannot shrink the delta.
import { createHash } from 'node:crypto';

export const FULL_CREDIT_DELTA_BYTES = 262144; // 256 KiB
// Beyond FULL_CREDIT_DELTA_BYTES the size points fall as (FULL_CREDIT_DELTA_BYTES / bytes) ** SIZE_EXPONENT:
// each doubling of the diff keeps 2 ** -0.25 (about 84%) of them, and they never reach zero.
export const SIZE_EXPONENT = 0.25;
export const DELETION_WEIGHT = 0;
export const SCORED_CHANGE_CATEGORIES = Object.freeze(['engine', 'adapter', 'extension', 'dependency']);

const JS_LIKE = /\.(?:[cm]?js|[cm]?ts|tsx|jsx)$/i;
const C_LIKE = /\.(?:[ch]|cc|cpp|hpp)$/i;
const LUA_LIKE = /\.lua$/i;
const JSON_LIKE = /\.json$/i;
const DOC_LIKE = /\.(?:md|txt)$/i;

const REGEX_PRE_KEYWORDS = new Set([
    'return', 'throw', 'case', 'delete', 'void', 'typeof', 'await', 'yield',
    'in', 'instanceof', 'new', 'of', 'else', 'do', 'default',
]);

function skipQuoted(text, start, quote) {
    let i = start + 1;
    while (i < text.length) {
        const ch = text[i];
        if (ch === '\\') {
            i += (text[i + 1] === '\r' && text[i + 2] === '\n') ? 3 : 2;
            continue;
        }
        if (ch === quote) return i + 1;
        if ((ch === '\n' || ch === '\r') && quote !== '`') return i;
        i++;
    }
    return text.length;
}

function skipRegex(text, start) {
    let i = start + 1, inClass = false;
    while (i < text.length) {
        const ch = text[i];
        if (ch === '\\') { i += 2; continue; }
        if (ch === '\n' || ch === '\r') return i;
        if (ch === '[') { inClass = true; i++; continue; }
        if (ch === ']' && inClass) { inClass = false; i++; continue; }
        if (ch === '/' && !inClass) {
            i++;
            while (i < text.length && /[a-z]/i.test(text[i])) i++;
            return i;
        }
        i++;
    }
    return text.length;
}

function createSpanCollector() {
    const spans = [];
    let curKind = null;
    let chunks = [];
    const emit = (kind, text) => {
        if (!text) return;
        if (curKind === kind) {
            chunks.push(text);
        } else {
            if (curKind !== null) spans.push({ kind: curKind, text: chunks.join('') });
            curKind = kind;
            chunks = [text];
        }
    };
    const finish = () => {
        if (curKind !== null) spans.push({ kind: curKind, text: chunks.join('') });
        return spans;
    };
    return { emit, finish };
}

function blankCommentText(text, from, to) {
    let out = '';
    for (let k = from; k < to; k++) out += text[k] === '\n' ? '\n' : ' ';
    return out;
}

function scanJsLike(text) {
    const { emit, finish } = createSpanCollector();
    const stack = [{ kind: 'code', depth: 0 }];
    let lastToken = 'start', lastIdent = '';

    const allowRegex = () => {
        if (lastToken === 'punct' || lastToken === 'start') return true;
        if (lastToken === 'ident' && REGEX_PRE_KEYWORDS.has(lastIdent)) return true;
        return false;
    };

    for (let i = 0; i < text.length;) {
        const top = stack[stack.length - 1];
        if (top.kind === 'template') {
            const ch = text[i];
            if (ch === '\\') {
                const len = (text[i + 1] === '\r' && text[i + 2] === '\n') ? 3
                    : text[i + 1] !== undefined ? 2 : 1;
                emit('literal', text.slice(i, i + len));
                i += len;
            } else if (ch === '$' && text[i + 1] === '{') {
                emit('literal', '${');
                stack.push({ kind: 'code', depth: 1 });
                lastToken = 'punct';
                lastIdent = '';
                i += 2;
            } else if (ch === '`') {
                emit('literal', '`');
                stack.pop();
                lastToken = 'value';
                lastIdent = '';
                i++;
            } else {
                emit('literal', ch);
                i++;
            }
            continue;
        }

        const ch = text[i];
        if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
            emit('code', ch);
            i++;
            continue;
        }
        if (ch === '/' && text[i + 1] === '/') {
            const s = i;
            i += 2;
            while (i < text.length && text[i] !== '\n') i++;
            emit('code', blankCommentText(text, s, i));
            continue;
        }
        if (ch === '/' && text[i + 1] === '*') {
            const e = text.indexOf('*/', i + 2);
            const end = e < 0 ? text.length : e + 2;
            emit('code', blankCommentText(text, i, end));
            i = end;
            continue;
        }
        if (ch === '"' || ch === "'") {
            const end = skipQuoted(text, i, ch);
            emit('literal', text.slice(i, end));
            lastToken = 'value';
            lastIdent = '';
            i = end;
            continue;
        }
        if (ch === '`') {
            emit('literal', '`');
            stack.push({ kind: 'template', depth: 0 });
            i++;
            continue;
        }
        if (ch === '/' && allowRegex()) {
            const end = skipRegex(text, i);
            emit('literal', text.slice(i, end));
            lastToken = 'value';
            lastIdent = '';
            i = end;
            continue;
        }
        if (ch === '{') {
            if (stack.length > 1) top.depth++;
            emit('code', ch);
            lastToken = 'punct';
            lastIdent = '';
            i++;
            continue;
        }
        if (ch === '}') {
            emit('code', ch);
            if (stack.length > 1) {
                top.depth--;
                if (top.depth === 0) {
                    stack.pop();
                } else {
                    lastToken = 'close';
                    lastIdent = '';
                }
            } else {
                lastToken = 'close';
                lastIdent = '';
            }
            i++;
            continue;
        }
        if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$') {
            let e = i + 1;
            while (e < text.length && /[A-Za-z0-9_$]/.test(text[e])) e++;
            lastIdent = text.slice(i, e);
            lastToken = 'ident';
            emit('code', lastIdent);
            i = e;
            continue;
        }
        if ((ch >= '0' && ch <= '9')) {
            let e = i + 1;
            while (e < text.length && /[A-Za-z0-9_.]/.test(text[e])) e++;
            lastToken = 'value';
            lastIdent = '';
            emit('code', text.slice(i, e));
            i = e;
            continue;
        }
        if (ch === ')' || ch === ']') {
            emit('code', ch);
            lastToken = 'close';
            lastIdent = '';
            i++;
            continue;
        }
        if ((ch === '+' && text[i + 1] === '+') || (ch === '-' && text[i + 1] === '-')) {
            emit('code', text.slice(i, i + 2));
            // Note: prefix/postfix ambiguity — treat ++/-- after value/close as postfix, else prefix punct.
            lastToken = (lastToken === 'value' || lastToken === 'ident' || lastToken === 'close') ? 'value' : 'punct';
            lastIdent = '';
            i += 2;
            continue;
        }
        emit('code', ch);
        lastToken = 'punct';
        lastIdent = '';
        i++;
    }
    return finish();
}

function scanCLike(text) {
    const { emit, finish } = createSpanCollector();
    for (let i = 0; i < text.length;) {
        const ch = text[i];
        if (ch === '"' || ch === "'") {
            const end = skipQuoted(text, i, ch);
            emit('literal', text.slice(i, end));
            i = end;
        } else if (ch === '/' && text[i + 1] === '/') {
            const s = i;
            while (i < text.length && text[i] !== '\n') i += (text[i] === '\\' && text[i + 1] === '\n') ? 2 : 1;
            emit('code', blankCommentText(text, s, i));
        } else if (ch === '/' && text[i + 1] === '*') {
            const e = text.indexOf('*/', i + 2);
            const end = e < 0 ? text.length : e + 2;
            emit('code', blankCommentText(text, i, end));
            i = end;
        } else {
            emit('code', ch);
            i++;
        }
    }
    return finish();
}

export function stripCComments(text) {
    return scanCLike(text).map(span => span.text).join('');
}

function scanLuaLike(text) {
    const longOpen = i => {
        const m = /^\[(=*)\[/.exec(text.slice(i, i + 64));
        return m ? m[1].length : -1;
    };
    const { emit, finish } = createSpanCollector();
    for (let i = 0; i < text.length;) {
        const ch = text[i];
        if (ch === '"' || ch === "'") {
            const end = skipQuoted(text, i, ch);
            emit('literal', text.slice(i, end));
            i = end;
        } else if (ch === '[' && longOpen(i) >= 0) {
            const lv = longOpen(i), close = ']' + '='.repeat(lv) + ']';
            const e = text.indexOf(close, i + lv + 2);
            const end = e < 0 ? text.length : e + close.length;
            emit('literal', text.slice(i, end));
            i = end;
        } else if (ch === '-' && text[i + 1] === '-') {
            const s = i, lv = longOpen(i + 2);
            let end;
            if (lv >= 0) {
                const close = ']' + '='.repeat(lv) + ']';
                const e = text.indexOf(close, i + 2 + lv + 2);
                end = e < 0 ? text.length : e + close.length;
            } else {
                end = i + 2;
                while (end < text.length && text[end] !== '\n') end++;
            }
            emit('code', blankCommentText(text, s, end));
            i = end;
        } else {
            emit('code', ch);
            i++;
        }
    }
    return finish();
}

export function stripLuaComments(text) {
    return scanLuaLike(text).map(span => span.text).join('');
}

function scanJsonLike(text) {
    const { emit, finish } = createSpanCollector();
    for (let i = 0; i < text.length;) {
        if (text[i] === '"') {
            const end = skipQuoted(text, i, '"');
            emit('literal', text.slice(i, end));
            i = end;
        } else {
            emit('code', text[i]);
            i++;
        }
    }
    return finish();
}

function normalizeSpans(spans) {
    const logicalLines = [];
    let pieces = [];
    let startsInLiteral = false;
    const pushLine = (endsInLiteral) => {
        logicalLines.push({ pieces, startsInLiteral, endsInLiteral });
        pieces = [];
        startsInLiteral = endsInLiteral;
    };
    for (const span of spans) {
        const parts = span.text.split(/\r?\n/);
        for (let idx = 0; idx < parts.length; idx++) {
            const part = parts[idx];
            if (part.length > 0) {
                if (pieces.length && pieces[pieces.length - 1].kind === span.kind) {
                    pieces[pieces.length - 1].text += part;
                } else {
                    pieces.push({ kind: span.kind, text: part });
                }
            }
            if (idx + 1 < parts.length) {
                pushLine(span.kind === 'literal');
            }
        }
    }
    pushLine(false);

    const lines = [];
    for (const line of logicalLines) {
        const rendered = line.pieces.map((piece, idx) => {
            if (piece.kind === 'literal') return piece.text;
            let text = piece.text.replace(/[ \t\r]+/g, ' ');
            if (idx === 0 && !line.startsInLiteral) text = text.trimStart();
            if (idx === line.pieces.length - 1 && !line.endsInLiteral) text = text.trimEnd();
            return text;
        }).join('');
        if (rendered.length > 0 || line.startsInLiteral || line.endsInLiteral) {
            lines.push(rendered);
        }
    }
    return lines.length ? lines.join('\n') + '\n' : '';
}

export function stripCommentsAndNormalize(path, text) {
    if (typeof text !== 'string' || !text.length) return '';
    if (DOC_LIKE.test(path)) return '';
    let spans;
    if (JS_LIKE.test(path)) spans = scanJsLike(text);
    else if (C_LIKE.test(path)) spans = scanCLike(text);
    else if (LUA_LIKE.test(path)) spans = scanLuaLike(text);
    else if (JSON_LIKE.test(path)) spans = scanJsonLike(text);
    else spans = [{ kind: 'code', text }];
    return normalizeSpans(spans);
}

function normalizedLines(normalized) {
    if (!normalized) return [];
    const lines = normalized.endsWith('\n') ? normalized.slice(0, -1).split('\n') : normalized.split('\n');
    return lines.map(line => ({ line, bytes: Buffer.byteLength(line, 'utf8') + 1 }));
}

function sumBytes(entries, from = 0, to = entries.length) {
    let total = 0;
    for (let i = from; i < to; i++) total += entries[i].bytes;
    return total;
}

// Fast Myers line diff over small-to-medium slices using integer line hashes.
function myersEditBytes(a, aStart, aLen, b, bStart, bLen, maxD = 2000) {
    if (aLen === 0) return { added: sumBytes(b, bStart, bStart + bLen), deleted: 0 };
    if (bLen === 0) return { added: 0, deleted: sumBytes(a, aStart, aStart + aLen) };
    const n = aLen, m = bLen, max = Math.min(n + m, maxD), offset = max;
    const v = new Int32Array(2 * max + 1);
    const trace = [];
    let foundD = -1;
    for (let d = 0; d <= max; d++) {
        trace.push(new Int32Array(v));
        for (let k = -d; k <= d; k += 2) {
            const idx = k + offset;
            let x;
            if (k === -d || (k !== d && v[idx - 1] < v[idx + 1])) x = v[idx + 1];
            else x = v[idx - 1] + 1;
            let y = x - k;
            while (x < n && y < m && a[aStart + x].line === b[bStart + y].line) { x++; y++; }
            v[idx] = x;
            if (x >= n && y >= m) { foundD = d; break; }
        }
        if (foundD >= 0) break;
    }
    if (foundD < 0) return null; // Exceeds edit-distance bound; let caller handle via patience/bag fallback.
    let x = n, y = m, added = 0, deleted = 0;
    for (let d = foundD; d > 0; d--) {
        const snap = trace[d], k = x - y, idx = k + offset;
        const down = k === -d || (k !== d && snap[idx - 1] < snap[idx + 1]);
        const prevK = down ? k + 1 : k - 1;
        const prevX = snap[prevK + offset], prevY = prevX - prevK;
        while (x > prevX && y > prevY) { x--; y--; }
        if (x > prevX) { deleted += a[aStart + x - 1].bytes; x--; }
        else if (y > prevY) { added += b[bStart + y - 1].bytes; y--; }
    }
    return { added, deleted };
}

function diffSlice(a, aStart, aEnd, b, bStart, bEnd) {
    while (aStart < aEnd && bStart < bEnd && a[aStart].line === b[bStart].line) { aStart++; bStart++; }
    while (aStart < aEnd && bStart < bEnd && a[aEnd - 1].line === b[bEnd - 1].line) { aEnd--; bEnd--; }
    const aLen = aEnd - aStart, bLen = bEnd - bStart;
    if (aLen === 0) return { addedNormalizedBytes: sumBytes(b, bStart, bEnd), deletedNormalizedBytes: 0 };
    if (bLen === 0) return { addedNormalizedBytes: 0, deletedNormalizedBytes: sumBytes(a, aStart, aEnd) };

    const exact = myersEditBytes(a, aStart, aLen, b, bStart, bLen);
    if (exact !== null) return { addedNormalizedBytes: exact.added, deletedNormalizedBytes: exact.deleted };

    // Large edit distance: split recursively along unique shared lines (Patience anchors).
    const aFreq = new Map(), bFreq = new Map();
    for (let i = aStart; i < aEnd; i++) aFreq.set(a[i].line, (aFreq.get(a[i].line) ?? 0) + 1);
    for (let j = bStart; j < bEnd; j++) bFreq.set(b[j].line, (bFreq.get(b[j].line) ?? 0) + 1);
    const bUnique = new Map();
    for (let j = bStart; j < bEnd; j++) if (bFreq.get(b[j].line) === 1 && aFreq.get(b[j].line) === 1) bUnique.set(b[j].line, j);
    const pairs = [];
    for (let i = aStart; i < aEnd; i++) {
        const j = bUnique.get(a[i].line);
        if (j !== undefined) pairs.push([i, j]);
    }
    if (pairs.length > 0) {
        // Longest increasing subsequence on j coordinates.
        const piles = [], prev = new Int32Array(pairs.length).fill(-1);
        for (let idx = 0; idx < pairs.length; idx++) {
            const jVal = pairs[idx][1];
            let lo = 0, hi = piles.length;
            while (lo < hi) { const mid = (lo + hi) >> 1; if (pairs[piles[mid]][1] < jVal) lo = mid + 1; else hi = mid; }
            if (lo > 0) prev[idx] = piles[lo - 1];
            piles[lo] = idx;
        }
        const anchors = [];
        for (let cur = piles[piles.length - 1]; cur >= 0; cur = prev[cur]) anchors.push(pairs[cur]);
        anchors.reverse();
        let added = 0, deleted = 0, pa = aStart, pb = bStart;
        for (const [ai, bj] of anchors) {
            const sub = diffSlice(a, pa, ai, b, pb, bj);
            added += sub.addedNormalizedBytes; deleted += sub.deletedNormalizedBytes;
            pa = ai + 1; pb = bj + 1;
        }
        const tail = diffSlice(a, pa, aEnd, b, pb, bEnd);
        return {
            addedNormalizedBytes: added + tail.addedNormalizedBytes,
            deletedNormalizedBytes: deleted + tail.deletedNormalizedBytes,
        };
    }

    // Fallback when a huge file (> 2000 edited lines) has no unique anchors: count unmatched line bytes.
    const counts = new Map();
    for (let i = aStart; i < aEnd; i++) counts.set(a[i].line, (counts.get(a[i].line) ?? 0) + 1);
    let deleted = 0, added = 0;
    for (let j = bStart; j < bEnd; j++) {
        const c = counts.get(b[j].line) ?? 0;
        if (c > 0) counts.set(b[j].line, c - 1);
        else added += b[j].bytes;
    }
    for (const [line, rem] of counts) if (rem > 0) deleted += rem * (Buffer.byteLength(line, 'utf8') + 1);
    return { addedNormalizedBytes: added, deletedNormalizedBytes: deleted };
}

export function computeFileNormalizedDelta({ path, beforeBytes = null, afterBytes = null, binary = false }) {
    if (binary) {
        return {
            addedNormalizedBytes: afterBytes ? afterBytes.length : 0,
            deletedNormalizedBytes: beforeBytes ? beforeBytes.length : 0,
        };
    }
    const beforeNorm = beforeBytes ? stripCommentsAndNormalize(path, Buffer.from(beforeBytes).toString('utf8')) : '';
    const afterNorm = afterBytes ? stripCommentsAndNormalize(path, Buffer.from(afterBytes).toString('utf8')) : '';
    if (beforeNorm === afterNorm) return { addedNormalizedBytes: 0, deletedNormalizedBytes: 0 };
    const a = normalizedLines(beforeNorm), b = normalizedLines(afterNorm);
    return diffSlice(a, 0, a.length, b, 0, b.length);
}

export function scoreCodeDelta(weightedDeltaBytes) {
    if (!Number.isFinite(weightedDeltaBytes) || weightedDeltaBytes < 0)
        throw new Error('Invalid weighted delta bytes');
    if (weightedDeltaBytes <= FULL_CREDIT_DELTA_BYTES) return 50;
    return 50 * (FULL_CREDIT_DELTA_BYTES / weightedDeltaBytes) ** SIZE_EXPONENT;
}

export function validateCodeDelta(value, { hasScoredFiles = true } = {}) {
    const fields = ['scoredCategories', 'fullCreditBytes', 'sizeExponent', 'deletionWeight',
        'addedNormalizedBytes', 'deletedNormalizedBytes', 'weightedDeltaBytes', 'rawPoints'];
    if (!value || typeof value !== 'object' || Array.isArray(value)
        || Object.keys(value).length !== fields.length || !fields.every(field => Object.hasOwn(value, field))
        || JSON.stringify(value.scoredCategories) !== JSON.stringify(SCORED_CHANGE_CATEGORIES)
        || value.fullCreditBytes !== FULL_CREDIT_DELTA_BYTES
        || value.sizeExponent !== SIZE_EXPONENT
        || value.deletionWeight !== DELETION_WEIGHT
        || !Number.isSafeInteger(value.addedNormalizedBytes) || value.addedNormalizedBytes < 0
        || !Number.isSafeInteger(value.deletedNormalizedBytes) || value.deletedNormalizedBytes < 0
        || !Number.isFinite(value.weightedDeltaBytes) || value.weightedDeltaBytes < 0
        || !Number.isFinite(value.rawPoints) || value.rawPoints < 0 || value.rawPoints > 50)
        throw new Error('Invalid Phase II code-delta summary');
    const expectedWeighted = value.addedNormalizedBytes + DELETION_WEIGHT * value.deletedNormalizedBytes;
    const expectedPoints = scoreCodeDelta(expectedWeighted);
    if (Math.abs(value.weightedDeltaBytes - expectedWeighted) > 1e-12
        || Math.abs(value.rawPoints - expectedPoints) > 1e-12)
        throw new Error('Phase II code-delta score disagrees with normalized byte counts');
    if (!hasScoredFiles && (value.addedNormalizedBytes !== 0 || value.deletedNormalizedBytes !== 0))
        throw new Error('Phase II code-delta counts cannot be non-zero without scored file changes');
    return value;
}

export function sha256Bytes(bytes) {
    return createHash('sha256').update(bytes).digest('hex');
}
