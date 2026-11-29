#!/usr/bin/env node
// Run the unscored Phase II worked example against the contestant’s adapter.
// Run from the repository root: node phase2/run-example.mjs
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, readdir, readFile, realpath } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const HERE = new URL('./', import.meta.url);
const readJson = rel => readFile(new URL(rel, HERE), 'utf8').then(JSON.parse);
const SAFE_RELATIVE_PATH = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))(?!.*\\)(?!.*\/\/)[A-Za-z0-9._@+-]+(?:\/[A-Za-z0-9._@+-]+)*$/;
const within = (parent, child) => {
    const rel = relative(parent, child);
    return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`));
};

async function sandboxAllowReadPaths() {
    const rootReal = await realpath(fileURLToPath(new URL('..', HERE)));
    const pkgPath = join(rootReal, 'package.json');
    let pkgText = null;
    try {
        const pkgStat = await lstat(pkgPath);
        if (pkgStat.isSymbolicLink() || !pkgStat.isFile()) {
            throw new Error('package.json must be a regular file');
        }
        pkgText = await readFile(pkgPath, 'utf8');
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    if (pkgText === null) return null;
    let pkg;
    try {
        pkg = JSON.parse(pkgText);
    } catch {
        throw new Error('package.json is not valid JSON');
    }
    if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg) || !Object.hasOwn(pkg, 'phase2') || pkg.phase2 === undefined) {
        return null;
    }
    const section = pkg.phase2;
    if (!section || typeof section !== 'object' || Array.isArray(section)) {
        throw new Error('package.json "phase2" must be a JSON object');
    }
    if (Object.keys(section).some(key => key !== 'sources')) {
        throw new Error('package.json "phase2" may only contain "sources"');
    }
    if (section.sources === undefined) return null;
    if (!Array.isArray(section.sources) || section.sources.length === 0 || section.sources.length > 256) {
        throw new Error('package.json phase2.sources must be a nonempty array of at most 256 paths');
    }
    const normalized = section.sources.map(raw => {
        if (typeof raw !== 'string') throw new Error('each package.json phase2.sources entry must be a string');
        if (raw === '.' || /^(?:\.\/)+$/.test(raw)) return '.';
        const stripped = raw.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '');
        if (stripped === '.') return '.';
        if (!stripped || !SAFE_RELATIVE_PATH.test(stripped) || stripped.split('/').some(seg => seg === '.' || seg === '..')) {
            throw new Error(`package.json phase2.sources entry must be "." or a safe relative path: ${raw}`);
        }
        return stripped;
    });
    if (normalized.includes('.')) return null;
    const allowed = new Set([
        await realpath(fileURLToPath(HERE)),
        await realpath(pkgPath),
    ]);
    try {
        allowed.add(await realpath(join(rootReal, 'phase2-adapter.mjs')));
    } catch { /* Missing adapter fails normally in main(). */ }
    for (const rel of normalized) {
        const target = resolve(rootReal, rel);
        let stat;
        try {
            stat = await lstat(target);
        } catch (error) {
            if (error.code === 'ENOENT') throw new Error(`package.json phase2.sources path does not exist: ${rel}`);
            throw error;
        }
        if (stat.isSymbolicLink() || (!stat.isFile() && !stat.isDirectory())) {
            throw new Error(`package.json phase2.sources path must be a regular file or directory: ${rel}`);
        }
        const resolved = await realpath(target);
        if (resolved === rootReal || !within(rootReal, resolved)) {
            throw new Error(`package.json phase2.sources path escapes the repository: ${rel}`);
        }
        allowed.add(resolved);
    }
    return [...allowed];
}

// A game names each extension module by its directory in this kit (`source`); the judge, like this
// runner, passes the module's module.json and .mjs files, read verbatim, to createSession as
// `config.jsModules`.
async function loadModule({ id, entry, source }) {
    const root = new URL(source, HERE);
    const files = {};
    async function walk(url, prefix = '') {
        const entries = (await readdir(url, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
            const rel = `${prefix}${entry.name}`;
            if (entry.isDirectory()) await walk(new URL(`${entry.name}/`, url), `${rel}/`);
            else if (entry.name.endsWith('.mjs') || rel === 'module.json')
                files[rel] = await readFile(new URL(entry.name, url), 'utf8');
        }
    }
    await walk(root);
    return { id, entry, files };
}

function canonicalJson(value) {
    if (Array.isArray(value)) return value.map(canonicalJson);
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonicalJson(value[k])]));
    }
    return value;
}

function resolveSchemaNode(root, node) {
    let current = node;
    const seen = new Set();
    const overlays = [];
    while (current?.$ref) {
        const ref = current.$ref;
        if (!ref.startsWith('#/$defs/')) break;
        if (seen.has(ref)) throw new Error(`Cyclic Livesnap schema reference: ${ref}`);
        seen.add(ref);
        const overlay = Object.fromEntries(Object.entries(current).filter(([k]) => k !== '$ref'));
        if (Object.keys(overlay).length) overlays.push(overlay);
        current = root.$defs?.[ref.slice(8)];
    }
    return overlays.length ? Object.assign({}, current, ...overlays.reverse()) : current;
}

function schemaTypeMatches(value, type) {
    if (type === 'null') return value === null;
    if (type === 'array') return Array.isArray(value);
    if (type === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
    if (type === 'integer') return Number.isSafeInteger(value);
    return typeof value === type;
}

function shallowBranchMatch(value, rawBranch, root) {
    const branch = resolveSchemaNode(root, rawBranch);
    if (!branch) return false;
    if (Array.isArray(branch.type) ? !branch.type.some(t => schemaTypeMatches(value, t))
        : branch.type !== undefined && !schemaTypeMatches(value, branch.type)) return false;
    if (Object.hasOwn(branch, 'const') && !isDeepStrictEqual(value, branch.const)) return false;
    if (Array.isArray(branch.enum) && !branch.enum.some(v => isDeepStrictEqual(v, value))) return false;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        if (Array.isArray(branch.required) && branch.required.some(k => !Object.hasOwn(value, k))) return false;
        if (branch.properties) {
            for (const [k, prop] of Object.entries(branch.properties)) {
                if (!Object.hasOwn(value, k)) continue;
                const p = resolveSchemaNode(root, prop);
                if (p?.type !== undefined && (Array.isArray(p.type)
                    ? !p.type.some(t => schemaTypeMatches(value[k], t))
                    : !schemaTypeMatches(value[k], p.type))) return false;
                if (Object.hasOwn(p ?? {}, 'const') && !isDeepStrictEqual(value[k], p.const)) return false;
                if (Array.isArray(p?.enum) && !p.enum.some(v => isDeepStrictEqual(v, value[k]))) return false;
            }
        }
    }
    return true;
}

function shallowDiscriminatorMatch(value, rawBranch, root) {
    const branch = resolveSchemaNode(root, rawBranch);
    if (!branch) return false;
    if (Array.isArray(branch.type) ? !branch.type.some(t => schemaTypeMatches(value, t))
        : branch.type !== undefined && !schemaTypeMatches(value, branch.type)) return false;
    if (Object.hasOwn(branch, 'const') && !isDeepStrictEqual(value, branch.const)) return false;
    if (Array.isArray(branch.enum) && !branch.enum.some(v => isDeepStrictEqual(v, value))) return false;
    if (value !== null && typeof value === 'object' && !Array.isArray(value) && branch.properties) {
        for (const [k, prop] of Object.entries(branch.properties)) {
            if (!Object.hasOwn(value, k)) continue;
            const p = resolveSchemaNode(root, prop);
            if (Object.hasOwn(p ?? {}, 'const') && !isDeepStrictEqual(value[k], p.const)) return false;
            if (Array.isArray(p?.enum) && !p.enum.some(v => isDeepStrictEqual(v, value[k]))) return false;
        }
    }
    return true;
}

function extendSchemaForModules(baseSchema, baseRegistry, modPayload) {
    if (!modPayload) return baseSchema;
    const objects = modPayload.objectTypes ?? [];
    const monsters = modPayload.monsterTypes ?? [];
    const artifacts = modPayload.artifactTypes ?? [];
    if (!objects.length && !monsters.length && !artifacts.length) return baseSchema;
    const extended = structuredClone(baseSchema);
    if (artifacts.length && Array.isArray(extended.$defs?.enum_artifact?.enum)) {
        extended.$defs.enum_artifact.enum.push(...artifacts.map(({ key }) => key));
    }
    for (const [kind, additions] of [['object', objects], ['monster', monsters]]) {
        if (!additions.length) continue;
        const base = new Set(baseSchema.$defs?.[`enum_${kind}`]?.enum ?? []);
        const validBase = new Set((baseRegistry?.enums?.[kind] ?? []).map(entry => entry.key));
        const usable = additions.filter(row => typeof row?.key === 'string' && validBase.has(row.like));
        if (!usable.length) continue;
        const visit = node => {
            if (node === null || typeof node !== 'object') return;
            if (typeof node.const === 'string' && base.has(node.const)) {
                const matching = usable.filter(({ like }) => like === node.const).map(({ key }) => key);
                if (matching.length) {
                    node.enum = [node.const, ...matching];
                    delete node.const;
                }
            }
            if (Array.isArray(node.enum) && node.enum.every(key => base.has(key))) {
                for (const { key, like } of usable) if (node.enum.includes(like)) node.enum.push(key);
            }
            for (const child of Array.isArray(node) ? node : Object.values(node)) visit(child);
        };
        visit(extended);
    }
    return extended;
}

class SchemaValidationError extends Error {}

function createSchemaChecker(root) {
    const regexCache = new Map();
    const compiledBool = new WeakMap();
    const compileRegex = pattern => {
        let re = regexCache.get(pattern);
        if (!re) {
            re = new RegExp(pattern, 'u');
            regexCache.set(pattern, re);
        }
        return re;
    };
    const primitiveKey = value => (typeof value === 'number' && Object.is(value, -0)
        ? 'number:-0'
        : (value === null || (typeof value !== 'object' && typeof value !== 'function')
            ? `${typeof value}:${String(value)}` : undefined));

    const compileMatch = node => {
        const prior = compiledBool.get(node);
        if (prior) return prior;
        let impl;
        const match = value => impl(value);
        compiledBool.set(node, match);
        const schema = resolveSchemaNode(root, node);
        if (!schema || typeof schema !== 'object') {
            impl = () => true;
            return match;
        }
        const oneOf = Array.isArray(schema.oneOf) ? schema.oneOf.map(compileMatch) : null;
        const anyOf = Array.isArray(schema.anyOf) ? schema.anyOf.map(compileMatch) : null;
        const allOf = Array.isArray(schema.allOf) ? schema.allOf.map(compileMatch) : null;
        const ifMatch = schema.if ? compileMatch(schema.if) : null;
        const thenMatch = schema.then ? compileMatch(schema.then) : null;
        const elseMatch = schema.else ? compileMatch(schema.else) : null;
        const primEnum = Array.isArray(schema.enum) && schema.enum.every(v => v === null || typeof v !== 'object')
            ? new Set(schema.enum.map(primitiveKey)) : null;
        const re = schema.pattern !== undefined ? compileRegex(schema.pattern) : null;
        const itemsMatch = schema.items ? compileMatch(schema.items) : null;
        const propEntries = Object.entries(schema.properties ?? {}).map(([k, v]) => [k, compileMatch(v)]);
        const propMap = new Map(propEntries);
        const propNamesMatch = schema.propertyNames ? compileMatch(schema.propertyNames) : null;
        const addlMatch = schema.additionalProperties && typeof schema.additionalProperties === 'object'
            ? compileMatch(schema.additionalProperties) : null;

        impl = value => {
            if (Array.isArray(value)) {
                for (let i = 0; i < value.length; i++) if (!Object.hasOwn(value, i)) return false;
            }
            if (oneOf) {
                let hits = 0;
                for (let i = 0; i < oneOf.length; i++) {
                    if (shallowBranchMatch(value, schema.oneOf[i], root) && oneOf[i](value)) hits++;
                    if (hits > 1) return false;
                }
                if (hits !== 1) return false;
            }
            if (anyOf && !schema.anyOf.some((branch, i) => shallowBranchMatch(value, branch, root) && anyOf[i](value))) {
                return false;
            }
            if (allOf && !allOf.every(fn => fn(value))) return false;
            if (ifMatch) {
                if (ifMatch(value) ? (thenMatch && !thenMatch(value)) : (elseMatch && !elseMatch(value))) return false;
            }
            if (Object.hasOwn(schema, 'const') && !isDeepStrictEqual(value, schema.const)) return false;
            if (Array.isArray(schema.enum)) {
                if (primEnum) {
                    const key = primitiveKey(value);
                    if (key === undefined || !primEnum.has(key)) return false;
                } else if (!schema.enum.some(v => isDeepStrictEqual(v, value))) {
                    return false;
                }
            }
            if (schema.type !== undefined) {
                const ok = Array.isArray(schema.type)
                    ? schema.type.some(t => schemaTypeMatches(value, t))
                    : schemaTypeMatches(value, schema.type);
                if (!ok) return false;
            }
            if (typeof value === 'string') {
                if (schema.minLength !== undefined || schema.maxLength !== undefined) {
                    const len = [...value].length;
                    if (schema.minLength !== undefined && len < schema.minLength) return false;
                    if (schema.maxLength !== undefined && len > schema.maxLength) return false;
                }
                if (re && !re.test(value)) return false;
            } else if (typeof value === 'number') {
                if (!Number.isFinite(value)) return false;
                if (schema.minimum !== undefined && value < schema.minimum) return false;
                if (schema.maximum !== undefined && value > schema.maximum) return false;
            } else if (Array.isArray(value)) {
                if (schema.minItems !== undefined && value.length < schema.minItems) return false;
                if (schema.maxItems !== undefined && value.length > schema.maxItems) return false;
                if (schema.uniqueItems) {
                    for (let i = 0; i < value.length; i++) {
                        for (let j = 0; j < i; j++) if (isDeepStrictEqual(value[i], value[j])) return false;
                    }
                }
                if (itemsMatch && !value.every(itemsMatch)) return false;
            } else if (value !== null && typeof value === 'object') {
                for (const req of schema.required ?? []) if (!Object.hasOwn(value, req)) return false;
                for (const [k, v] of Object.entries(value)) {
                    if (propNamesMatch && !propNamesMatch(k)) return false;
                    const pm = propMap.get(k);
                    if (pm) { if (!pm(v)) return false; }
                    else if (schema.additionalProperties === false) return false;
                    else if (addlMatch && !addlMatch(v)) return false;
                }
            }
            return true;
        };
        return match;
    };

    const fail = (path, msg) => { throw new SchemaValidationError(`${path}: ${msg}`); };

    const assertNode = (value, rawNode, path) => {
        if (compileMatch(rawNode)(value)) return;
        const schema = resolveSchemaNode(root, rawNode);
        if (!schema || typeof schema !== 'object') return;
        if (schema.oneOf || schema.anyOf) {
            const branches = schema.oneOf ?? schema.anyOf;
            const matched = branches.filter(branch => shallowBranchMatch(value, branch, root) && compileMatch(branch)(value));
            if (schema.oneOf ? matched.length !== 1 : matched.length === 0) {
                const candidates = branches.filter(branch => shallowDiscriminatorMatch(value, branch, root));
                if (candidates.length === 1) {
                    assertNode(value, candidates[0], path);
                }
                fail(path, schema.oneOf
                    ? `expected exactly one of ${branches.length} schema arms`
                    : `expected one of ${branches.length} schema arms`);
            }
        }
        if (Array.isArray(schema.allOf)) {
            for (const sub of schema.allOf) assertNode(value, sub, path);
        }
        if (schema.if) {
            if (compileMatch(schema.if)(value)) {
                if (schema.then) assertNode(value, schema.then, path);
            } else if (schema.else) {
                assertNode(value, schema.else, path);
            }
        }
        if (Object.hasOwn(schema, 'const') && !isDeepStrictEqual(value, schema.const)) {
            fail(path, `expected ${JSON.stringify(schema.const)}, got ${previewValue(value)}`);
        }
        if (Array.isArray(schema.enum) && !schema.enum.some(v => isDeepStrictEqual(v, value))) {
            fail(path, `invalid enum value ${previewValue(value)}`);
        }
        if (schema.type !== undefined) {
            const ok = Array.isArray(schema.type)
                ? schema.type.some(t => schemaTypeMatches(value, t))
                : schemaTypeMatches(value, schema.type);
            if (!ok) {
                const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
                fail(path, `expected ${schema.type}, got ${actual}`);
            }
        }
        if (typeof value === 'string') {
            const len = [...value].length;
            if (schema.minLength !== undefined && len < schema.minLength) fail(path, `string shorter than minLength ${schema.minLength}`);
            if (schema.maxLength !== undefined && len > schema.maxLength) fail(path, `string longer than maxLength ${schema.maxLength}`);
            if (schema.pattern !== undefined && !compileRegex(schema.pattern).test(value)) {
                fail(path, `value does not match ${schema.pattern}`);
            }
        } else if (typeof value === 'number') {
            if (!Number.isFinite(value)) fail(path, 'number must be finite');
            if (schema.minimum !== undefined && value < schema.minimum) fail(path, `minimum is ${schema.minimum}`);
            if (schema.maximum !== undefined && value > schema.maximum) fail(path, `maximum is ${schema.maximum}`);
        } else if (Array.isArray(value)) {
            for (let i = 0; i < value.length; i++) if (!Object.hasOwn(value, i)) fail(`${path}/${i}`, 'sparse array slot');
            if (schema.minItems !== undefined && value.length < schema.minItems) fail(path, `minItems is ${schema.minItems}`);
            if (schema.maxItems !== undefined && value.length > schema.maxItems) fail(path, `maxItems is ${schema.maxItems}`);
            if (schema.uniqueItems) {
                for (let i = 0; i < value.length; i++) {
                    for (let j = 0; j < i; j++) if (isDeepStrictEqual(value[i], value[j])) fail(`${path}/${i}`, `duplicates item ${j}`);
                }
            }
            if (schema.items) {
                const itemMatch = compileMatch(schema.items);
                for (let i = 0; i < value.length; i++) if (!itemMatch(value[i])) assertNode(value[i], schema.items, `${path}/${i}`);
            }
        } else if (value !== null && typeof value === 'object') {
            for (const req of schema.required ?? []) {
                if (!Object.hasOwn(value, req)) fail(`${path}/${req}`, 'required property is absent');
            }
            const props = schema.properties ?? {};
            for (const [k, v] of Object.entries(value)) {
                const childPath = `${path}/${k}`;
                if (schema.propertyNames) assertNode(k, schema.propertyNames, childPath);
                if (Object.hasOwn(props, k)) assertNode(v, props[k], childPath);
                else if (schema.additionalProperties === false) fail(childPath, 'unknown property is not allowed');
                else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
                    assertNode(v, schema.additionalProperties, childPath);
                }
            }
        }
        fail(path, 'schema validation failed');
    };

    return (value, rawNode, path) => assertNode(value, rawNode, path);
}

function validateExportedSession(record, baseSchema, baseRegistry) {
    const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (!isObj(record) || record.format !== 'mazes-phase2-session-3'
        || !isObj(record.config) || !isObj(record.settings) || !isObj(record.game)
        || Object.keys(record).some(k => !['format', 'config', 'settings', 'game'].includes(k))) {
        throw new SchemaValidationError('expected a closed mazes-phase2-session-3 record');
    }
    const cfg = record.config;
    if (!Number.isSafeInteger(cfg.seed) || typeof cfg.datetime !== 'string' || !/^[0-9]{14}$/.test(cfg.datetime)
        || !Number.isSafeInteger(cfg.tzOffset) || typeof cfg.nethackrc !== 'string'
        || (cfg.unix_username !== undefined && typeof cfg.unix_username !== 'string')
        || (cfg.configfile_path !== undefined && typeof cfg.configfile_path !== 'string')
        || (cfg.jsModules !== undefined && (!Array.isArray(cfg.jsModules) || cfg.jsModules.length === 0
            || cfg.jsModules.some(m => !isObj(m) || typeof m.id !== 'string' || typeof m.entry !== 'string' || !isObj(m.files))))
        || Object.keys(cfg).some(k => ![
            'seed', 'datetime', 'tzOffset', 'nethackrc', 'jsModules', 'unix_username', 'configfile_path',
        ].includes(k))) {
        throw new SchemaValidationError('session.config is invalid or contains unsupported keys (e.g. historyLimit or empty jsModules)');
    }
    if (typeof record.settings.historyEnabled !== 'boolean'
        || Object.keys(record.settings).some(k => k !== 'historyEnabled')) {
        throw new SchemaValidationError('session.settings must contain only boolean historyEnabled');
    }
    const game = record.game;
    const modPayload = game.parts?.global?.extensions?.['ai.mazesofmenace.phase2.modules.v1'];
    const schema = extendSchemaForModules(baseSchema, baseRegistry, modPayload);
    const assertNode = createSchemaChecker(schema);
    if (isObj(game.manifest)) assertNode(game.manifest, schema.$defs.manifest, 'game/manifest');
    if (isObj(game.parts)) {
        for (const [id, part] of Object.entries(game.parts)) {
            if (!isObj(part)) continue;
            const def = id === 'global' ? schema.$defs.globalDocument
                : id === 'presentation' ? schema.$defs.presentationDocument
                    : /^level:[A-Za-z0-9._:-]+$/.test(id) ? schema.$defs.levelDocument : null;
            if (def) assertNode(part, def, `game/parts/${id}`);
        }
    }
    assertNode(game, schema.$defs.bundle, 'game');
}

function pickSchemaBranch(value, rawNode, root) {
    let schema = resolveSchemaNode(root, rawNode);
    const seen = new Set();
    while (schema && (schema.oneOf || schema.anyOf)) {
        if (seen.has(schema)) break;
        seen.add(schema);
        const arms = schema.oneOf ?? schema.anyOf;
        const hit = arms.find(arm => shallowBranchMatch(value, arm, root)) ?? arms[0];
        schema = resolveSchemaNode(root, hit);
    }
    return schema;
}

function expandSchemaDefaults(value, rawNode, root) {
    const schema = pickSchemaBranch(value, rawNode, root);
    if (Array.isArray(value)) {
        return schema?.items
            ? value.map(item => expandSchemaDefaults(item, schema.items, root))
            : structuredClone(value);
    }
    if (value === null || typeof value !== 'object') return value;
    const out = {};
    const properties = schema?.properties ?? {};
    for (const [name, childSchema] of Object.entries(properties)) {
        if (Object.hasOwn(value, name)) {
            out[name] = expandSchemaDefaults(value[name], childSchema, root);
        } else if (childSchema?.['x-livesnap-default'] === true) {
            out[name] = structuredClone(childSchema.default);
        }
    }
    for (const [name, child] of Object.entries(value)) {
        if (Object.hasOwn(properties, name)) continue;
        const extraSchema = schema?.additionalProperties && typeof schema.additionalProperties === 'object'
            ? schema.additionalProperties : null;
        out[name] = extraSchema ? expandSchemaDefaults(child, extraSchema, root) : structuredClone(child);
    }
    return out;
}

function trimMessageRows(text) {
    return text.split('\n').map(row => row.replace(/ +$/, '')).join('\n');
}

function canonicalPortable(record, schema) {
    if (!record || typeof record !== 'object' || Array.isArray(record)
        || record.format !== 'mazes-phase2-session-3'
        || !record.config || !record.settings || record.game?.schemaVersion !== 1) {
        throw new Error('Expected a mazes-phase2-session-3 Livesnap record');
    }
    const game = expandSchemaDefaults(record.game, schema.$defs.bundle, schema);
    for (const { part } of game.manifest?.levels ?? []) {
        const memory = game.parts?.[part?.partId]?.map?.memory;
        const cells = memory?.lastSeenTerrain;
        if (!cells) continue;
        for (let i = 0; i < cells.length; i++) if (cells[i] === null) cells[i] = 'stone';
        if (cells.every(cell => cell === 'stone')) delete memory.lastSeenTerrain;
    }
    const command = game.parts?.global?.commandContext;
    if (command) {
        command.heroMovesThisCycle = true;
        if (command.monsterAlignmentCacheMove !== game.manifest?.checkpoint?.moves) {
            command.monsterAlignmentCacheMove = '0';
            command.monsterAlignmentCacheSpecialLevel = null;
        }
    }
    const messageWindow = game.parts?.presentation?.messageWindow;
    if (messageWindow?.currentMessages) {
        messageWindow.currentMessages = messageWindow.currentMessages.map(trimMessageRows);
    }
    for (const field of ['gameId', 'generation', 'producer', 'integrity', 'meta', 'presentation']) {
        delete game.manifest[field];
    }
    if (game.manifest.checkpoint) {
        delete game.manifest.checkpoint.inputSequence;
        delete game.manifest.checkpoint.turnSequence;
    }
    if (Array.isArray(game.manifest.levels)) {
        game.manifest.levels.sort((a, b) => (a.levelId < b.levelId ? -1 : a.levelId > b.levelId ? 1 : 0));
    }
    if (game.parts) {
        delete game.parts.presentation;
        delete game.parts.global?.identity?.gameId;
        delete game.parts.global?.time?.turnSequence;
    }
    const global = game.parts?.global;
    for (const eggs of [global?.knowledge?.eggKnowledge, global?.tutorial?.suspension?.eggKnowledge]) {
        for (const [species, known] of Object.entries(eggs ?? {})) {
            if (known === false) delete eggs[species];
        }
    }
    return canonicalJson({
        format: record.format, config: record.config, settings: record.settings, game,
    });
}

function versionMarkerColumn(cells) {
    const text = cells.map(cell => cell.ch).join('');
    const match = /Version\s+\d+\.\d+\.\d+/.exec(text);
    return match ? [...text.slice(0, match.index)].length : -1;
}

function screensEqual(actual, expected) {
    if (isDeepStrictEqual(actual, expected)) return true;
    if (!isDeepStrictEqual(actual?.cursor, expected?.cursor)
        || !Array.isArray(actual?.cells) || !Array.isArray(expected?.cells)
        || actual.cells.length !== expected.cells.length) return false;
    for (let row = 0; row < actual.cells.length; row++) {
        const left = actual.cells[row], right = expected.cells[row];
        if (isDeepStrictEqual(left, right)) continue;
        const col = versionMarkerColumn(left);
        if (col < 0 || versionMarkerColumn(right) !== col
            || !isDeepStrictEqual(left.slice(0, col), right.slice(0, col))) return false;
    }
    return true;
}

const RNG_CALL_PATTERN = /^(?:rn2|rnd|rn1|rnl|rne|rnz|d)\(-?\d+(?:,-?\d+)?\)=-?\d+$/;

function hasExactOwnFields(value, fields) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        && Object.keys(value).length === fields.length
        && fields.every(field => Object.hasOwn(value, field));
}

function validateScreenShape(label, screen) {
    if (!hasExactOwnFields(screen, ['cells', 'cursor']) || !Array.isArray(screen.cells) || screen.cells.length !== 24) {
        throw new Error(`${label}: screen must have exact fields { cells[24], cursor }`);
    }
    for (const row of screen.cells) {
        if (!Array.isArray(row) || row.length !== 80) {
            throw new Error(`${label}: each screen row must have 80 cells`);
        }
        for (const cell of row) {
            if (!hasExactOwnFields(cell, ['ch', 'color', 'attr'])
                || typeof cell.ch !== 'string' || [...cell.ch].length !== 1
                || (cell.ch.codePointAt(0) >= 0xd800 && cell.ch.codePointAt(0) <= 0xdfff)
                || !(cell.color === 'default' || (Number.isInteger(cell.color) && cell.color >= 0 && cell.color <= 255)
                    || (typeof cell.color === 'string' && /^#[0-9a-f]{6}$/.test(cell.color)))
                || !Number.isInteger(cell.attr) || cell.attr < 0 || cell.attr > 7) {
                throw new Error(`${label}: invalid closed cell { ch, color, attr }`);
            }
        }
    }
    const cursor = screen.cursor;
    if (!hasExactOwnFields(cursor, ['row', 'col', 'visible'])
        || !Number.isInteger(cursor.row) || cursor.row < 0 || cursor.row >= 24
        || !Number.isInteger(cursor.col) || cursor.col < 0 || cursor.col >= 80
        || typeof cursor.visible !== 'boolean') {
        throw new Error(`${label}: cursor must have exact fields { row, col, visible }`);
    }
}

function validateObservationShape(label, obs) {
    if (!obs || typeof obs !== 'object') {
        throw new Error(`${label}: observation must be an object`);
    }
    if (obs.phase !== 'command' && obs.phase !== 'prompt' && obs.phase !== 'terminal') {
        throw new Error(`${label}: invalid observation phase ${JSON.stringify(obs.phase)}`);
    }
    if (!Number.isInteger(obs.turn) || obs.turn < 0) {
        throw new Error(`${label}: observation.turn must be a non-negative integer`);
    }
    if (!Array.isArray(obs.rng) || Object.keys(obs.rng).length !== obs.rng.length
        || !obs.rng.every(call => typeof call === 'string' && RNG_CALL_PATTERN.test(call))) {
        throw new Error(`${label}: observation.rng must be a dense array of canonical PRNG strings`);
    }
    if (!Array.isArray(obs.animationFrames) || Object.keys(obs.animationFrames).length !== obs.animationFrames.length) {
        throw new Error(`${label}: observation.animationFrames must be a dense array`);
    }
    for (const frame of obs.animationFrames) validateScreenShape(label, frame);
    validateScreenShape(label, obs.screen);
}

function sessionStorage() {
    const values = new Map();
    return Object.freeze({
        getItem: key => (values.has(String(key)) ? values.get(String(key)) : null),
        setItem: (key, value) => values.set(String(key), String(value)),
        removeItem: key => values.delete(String(key)),
        key: index => [...values.keys()][index] ?? null,
        get length() { return values.size; },
    });
}

function previewValue(value) {
    const text = JSON.stringify(value);
    if (text === undefined) return 'undefined';
    return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function firstDifference(actual, expected, path = '$') {
    if (Object.is(actual, expected)) return null;
    if (actual === null || expected === null || typeof actual !== 'object' || typeof expected !== 'object'
        || Array.isArray(actual) !== Array.isArray(expected)) {
        return { path, actual: previewValue(actual), expected: previewValue(expected) };
    }
    if (Array.isArray(actual) && actual.length !== expected.length) {
        return { path: `${path}.length`, actual: String(actual.length), expected: String(expected.length) };
    }
    for (const key of [...new Set([...Object.keys(actual), ...Object.keys(expected)])]) {
        if (!Object.hasOwn(actual, key)) return { path: `${path}.${key}`, actual: 'missing', expected: previewValue(expected[key]) };
        if (!Object.hasOwn(expected, key)) return { path: `${path}.${key}`, actual: previewValue(actual[key]), expected: 'absent' };
        const nested = firstDifference(actual[key], expected[key], `${path}.${key}`);
        if (nested) return nested;
    }
    return null;
}

async function main() {
    const allowReads = process.env.PHASE2_EXAMPLE_SANDBOXED === '1' ? null : await sandboxAllowReadPaths();
    if (allowReads && process.allowedNodeEnvironmentFlags?.has('--permission')) {
        const result = spawnSync(process.execPath, [
            '--permission',
            ...allowReads.map(path => `--allow-fs-read=${path}`),
            fileURLToPath(import.meta.url),
        ], {
            env: { ...process.env, PHASE2_EXAMPLE_SANDBOXED: '1' },
            stdio: 'inherit',
        });
        if (result.error) throw result.error;
        process.exitCode = result.status ?? 1;
        return;
    }
    const adapterUrl = new URL('../phase2-adapter.mjs', HERE);
    const adapter = await import(adapterUrl).catch(error => {
        throw new Error(`Could not load ../phase2-adapter.mjs (${error.message})`);
    });
    const livesnapSchema = await readJson('./state/livesnap.schema.json');
    const livesnapRegistry = await readJson('./state/nethack-5.0.0.json');
    const example = await readJson('./example/session.json');
    if (example?.format !== 'mazes-phase2-case-1' || !Array.isArray(example.segments) || !example.segments.length) {
        throw new Error('Invalid worked example session format');
    }
    const checkpointByBoundary = new Map((example.checkpoints ?? []).map(cp => [cp.boundary, cp]));
    const loadedRecords = new Map();
    async function loadExampleRecord(entry) {
        if (loadedRecords.has(entry.record)) return loadedRecords.get(entry.record);
        const raw = await readFile(new URL(`./example/${entry.record}`, HERE));
        const digest = createHash('sha256').update(raw).digest('hex');
        if (digest !== entry.sha256) {
            throw new Error(`Worked example record ${entry.record} digest mismatch`);
        }
        const parsed = JSON.parse(raw.toString('utf8'));
        loadedRecords.set(entry.record, parsed);
        return parsed;
    }

    let boundary = 0;
    const allObservations = [];
    const sharedStorage = sessionStorage();
    for (const [segmentIndex, segment] of example.segments.entries()) {
        let baseConfig = segment.config;
        let expectedImport = null;
        if (segment.load) {
            expectedImport = await loadExampleRecord(segment.load);
            baseConfig = baseConfig ?? expectedImport.config;
        }
        const config = baseConfig?.jsModules
            ? {
                ...baseConfig,
                jsModules: await Promise.all(baseConfig.jsModules.map(mod => (Object.hasOwn(mod, 'files') ? mod : loadModule(mod)))),
            }
            : baseConfig;
        const opened = segment.load
            ? await adapter.importLivesnap(structuredClone(expectedImport), config, { storage: sessionStorage() })
            : await adapter.createSession(config, { storage: sharedStorage });
        const { session } = opened;
        let observation = opened.observation;
        validateObservationShape(`boundary ${boundary} (segment ${segmentIndex + 1})`, observation);
        if (segment.load) {
            if (observation?.phase !== 'command') {
                throw new Error(`segment ${segmentIndex + 1} (${segment.load.record}): import must return phase "command", got ${observation?.phase}`);
            }
            if (observation.rng.length) {
                throw new Error(`segment ${segmentIndex + 1} (${segment.load.record}): import must consume no PRNG calls`);
            }
            if (observation.animationFrames.length) {
                throw new Error(`segment ${segmentIndex + 1} (${segment.load.record}): import must return animationFrames: []`);
            }
        }
        try {
            const checkBoundary = async () => {
                const cp = checkpointByBoundary.get(boundary);
                if (!cp || cp.kind !== 'export') return;
                const expectedLivesnap = await loadExampleRecord(cp);
                const exported = await session.exportLivesnap();
                // Validate full schema (including parts.presentation) before
                // canonicalPortable() removes process-local presentation fields.
                try {
                    validateExportedSession(exported, livesnapSchema, livesnapRegistry);
                } catch (error) {
                    throw new Error(`boundary ${boundary} (segment ${segmentIndex + 1}): exported Livesnap failed schema validation (${error.message})`);
                }
                const actualCanonical = canonicalPortable(exported, livesnapSchema);
                const expectedCanonical = canonicalPortable(expectedLivesnap, livesnapSchema);
                if (!isDeepStrictEqual(actualCanonical, expectedCanonical)) {
                    const diff = firstDifference(actualCanonical, expectedCanonical);
                    const detail = diff ? ` at ${diff.path} (got ${diff.actual}, expected ${diff.expected})` : '';
                    throw new Error(`boundary ${boundary} (segment ${segmentIndex + 1}): exported Livesnap differs semantically from ${cp.record}${detail}`);
                }
            };
            allObservations.push(observation);
            await checkBoundary();
            boundary++;
            for (const key of segment.keys) {
                observation = await session.step(key);
                validateObservationShape(`boundary ${boundary} (segment ${segmentIndex + 1})`, observation);
                allObservations.push(observation);
                await checkBoundary();
                boundary++;
            }
        } finally {
            await session.close();
        }
        const label = segment.load ? `import ${segment.load.record}` : 'new game';
        console.log(`ok  segment ${segmentIndex + 1} (${label}, ${segment.keys.length} keys)`);
    }

    const actualRng = allObservations.flatMap(obs => obs.rng ?? []);
    if (!isDeepStrictEqual(actualRng, example.reference.rng)) {
        const idx = actualRng.findIndex((call, i) => call !== example.reference.rng[i]);
        const at = idx >= 0 ? idx : Math.min(actualRng.length, example.reference.rng.length);
        throw new Error(`RNG mismatch at call ${at} (expected ${example.reference.rng[at]}, got ${actualRng[at]})`);
    }
    const actualScreens = allObservations.flatMap(obs => [...(obs.animationFrames ?? []), obs.screen]);
    if (actualScreens.length !== example.reference.screens.length) {
        throw new Error(`Screen count mismatch (expected ${example.reference.screens.length}, got ${actualScreens.length})`);
    }
    for (let i = 0; i < actualScreens.length; i++) {
        if (!screensEqual(actualScreens[i], example.reference.screens[i])) {
            throw new Error(`Screen mismatch at screen ${i}`);
        }
    }
    console.log('PASS: worked example succeeded (unscored sanity check).');
}

await main().catch(error => {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
});
