const SAFE_RELATIVE_PATH = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))(?!.*\\)(?!.*\/\/)[A-Za-z0-9._@+-]+(?:\/[A-Za-z0-9._@+-]+)*$/;
const bytewise = (a, b) => Buffer.from(a).compare(Buffer.from(b));
const covers = (root, path) => root === '.' || path === root || path.startsWith(`${root}/`);
export function invalidSubmission(message) {
    return Object.assign(new Error(message), { code: 'invalid-submission' });
}

function normalizeDeclaredEntry(raw) {
    if (typeof raw !== 'string') {
        throw invalidSubmission('each package.json phase2.sources entry must be a string');
    }
    if (raw === '.' || /^(?:\.\/)+$/.test(raw)) return '.';
    let stripped = raw.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '');
    if (stripped === '.') return '.';
    if (!stripped || !SAFE_RELATIVE_PATH.test(stripped) || stripped.split('/').some(seg => seg === '.' || seg === '..')) {
        throw invalidSubmission(`package.json phase2.sources entry must be "." or a safe relative path: ${raw}`);
    }
    return stripped;
}

function canonicalSourceList(paths) {
    const unique = [...new Set(paths)];
    if (unique.includes('.')) return ['.'];
    const collapsed = unique.filter(path => !unique.some(other => other !== path && covers(other, path)));
    return collapsed.sort(bytewise);
}

export function parsePackagePhase2Sources(packageJsonTextOrObject) {
    let pkg = packageJsonTextOrObject;
    if (typeof packageJsonTextOrObject === 'string') {
        try {
            pkg = JSON.parse(packageJsonTextOrObject);
        } catch {
            throw invalidSubmission('package.json is not valid JSON');
        }
    }
    if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) {
        throw invalidSubmission('package.json must be a JSON object');
    }
    if (!Object.hasOwn(pkg, 'phase2') || pkg.phase2 === undefined) {
        return null;
    }
    const section = pkg.phase2;
    if (!section || typeof section !== 'object' || Array.isArray(section)) {
        throw invalidSubmission('package.json "phase2" must be a JSON object');
    }
    if (Object.keys(section).some(key => key !== 'sources')) {
        throw invalidSubmission('package.json "phase2" may only contain "sources"');
    }
    if (section.sources === undefined) {
        return null;
    }
    if (!Array.isArray(section.sources) || section.sources.length === 0 || section.sources.length > 256) {
        throw invalidSubmission('package.json phase2.sources must be a nonempty array of at most 256 paths');
    }
    return canonicalSourceList(section.sources.map(normalizeDeclaredEntry));
}

export function expandRuntimeSourcePaths(declaredSources, {
    adapter = 'phase2-adapter.mjs',
    hasPackageJson = true,
    hasPhase2Directory = true,
} = {}) {
    if (!declaredSources || declaredSources.includes('.')) return ['.'];
    return canonicalSourceList([
        ...declaredSources,
        adapter,
        ...(hasPackageJson ? ['package.json'] : []),
        ...(hasPhase2Directory ? ['phase2'] : []),
    ]);
}

