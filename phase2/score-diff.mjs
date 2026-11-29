// Run from the root of the contestant repository.
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { buildChangeReport } from './diff/change-report.mjs';
import { sha256Bytes } from './diff/code-delta.mjs';

function git(...args) {
    return execFileSync('git', args, { maxBuffer: 64 * 1024 * 1024 });
}
function resolveCommit(ref) {
    return git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').toString().trim();
}
function tryResolveCommit(ref) {
    try {
        return execFileSync('git', ['rev-parse', '--verify', '--end-of-options', ref + '^{commit}'], {
            maxBuffer: 64 * 1024 * 1024,
            stdio: ['ignore', 'pipe', 'pipe'],
        }).toString().trim();
    } catch {
        return null;
    }
}

async function main([baseline, candidate = 'HEAD', ...extra]) {
    if (!baseline || extra.length) throw new Error('Usage: node phase2/score-diff.mjs PHASE_I_COMMIT [CANDIDATE]');
    const release = tryResolveCommit('refs/remotes/upstream/phase2') ?? resolveCommit('HEAD');
    const tree = git('ls-tree', '-rz', release, '--', 'phase2/').toString();
    const blobs = tree.split('\0').filter(Boolean).map(row => row.split('\t', 1)[0].split(' ')[2]);
    if (!blobs.length) throw new Error('No phase2/ kit found in upstream/phase2 or HEAD.');
    const template = JSON.parse(await readFile(new URL('./diff/template.json', import.meta.url)));
    const report = await buildChangeReport({
        repository: '.', owner: 'local', repositoryName: 'local/submission',
        submissionCommit: resolveCommit(candidate), phase1Baseline: resolveCommit(baseline),
        kitManifestSha256: '0'.repeat(64),
        kitFileSha256s: [...new Set(blobs)].map(id => sha256Bytes(git('cat-file', 'blob', id))),
        upstreamTemplate: { files: new Map(template.files), gitlinks: new Map(template.gitlinks) },
    });
    console.log(JSON.stringify({ baseline: report.phase1Baseline, candidate: report.submission.commit,
        ...report.codeDelta }, null, 2));
}
main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
