// fncov.mjs: which functions of js/generated/ run, over a list of sessions.
//
//   node tools/coverage/fncov.mjs <out.json> <session.json>...
//
// Replays each session's inputs with runSegment (no comparison; coverage only depends on the
// inputs) under V8 precise call counts. Each segment gets its own copy of the module graph
// (js/boot/isolation.mjs), so counts are summed per file URL without the query string, then by
// function start offset. Writes {file: {"offset name": count}}; merge with fncov-merge.mjs.
import { Session } from 'node:inspector/promises';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const [out, ...files] = process.argv.slice(2);
const s = new Session();
s.connect();
await s.post('Profiler.enable');
await s.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });

const acc = {};
async function take() {
    const { result } = await s.post('Profiler.takePreciseCoverage');
    for (const sc of result) {
        const m = sc.url.match(/\/js\/(generated|lua-js|boot|libc)\/[^?]*/);
        if (!m) continue;
        const f = (acc[m[0]] ||= {});
        for (const fn of sc.functions) {
            const r = fn.ranges[0];
            const k = r.startOffset + ' ' + (fn.functionName || '(anon)');
            f[k] = (f[k] || 0) + r.count;
        }
    }
}

const { normalizeSession } = await import(join(ROOT, 'frozen/session_loader.mjs'));
const { runSegment } = await import(join(ROOT, 'js/jsmain.js'));
let n = 0;
for (const path of files) {
    try {
        const segs = normalizeSession(JSON.parse(readFileSync(path, 'utf8'))).segments;
        const m = new Map();   // Web-Storage-shaped, as in frozen/ps_test_runner.mjs
        const storage = {
            getItem(k) { return m.has(k) ? m.get(k) : null; },
            setItem(k, v) { m.set(k, String(v)); },
            removeItem(k) { m.delete(k); },
            get length() { return m.size; },
            key(i) { let j = 0; for (const k of m.keys()) { if (j === i) return k; j++; } return null; },
        };
        for (const seg of segs) {
            await runSegment({ seed: seg.seed, datetime: seg.datetime, nethackrc: seg.nethackrc,
                moves: seg.moves, storage });
        }
    } catch (e) {
        process.stderr.write(`ERR ${path}: ${e.message}\n`);
    }
    if (++n % 10 === 0) await take();
}
await take();
writeFileSync(out, JSON.stringify(acc));
process.stderr.write(`done ${n}\n`);
