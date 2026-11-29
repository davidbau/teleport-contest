// Reproducible Phase I -> Phase II source-change report and deterministic
// comment-stripped normalized Code Delta measurement.
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {realpath} from 'node:fs/promises';
import {
    computeFileNormalizedDelta,
    DELETION_WEIGHT,
    FULL_CREDIT_DELTA_BYTES,
    SCORED_CHANGE_CATEGORIES,
    scoreCodeDelta,
    sha256Bytes,
    validateCodeDelta,
    SIZE_EXPONENT,
} from './code-delta.mjs';
import {expandRuntimeSourcePaths,parsePackagePhase2Sources} from './source-selection.mjs';

const run=promisify(execFile),hash=value=>createHash('sha256').update(value).digest('hex');
const commit=value=>typeof value==='string'&&/^[0-9a-f]{40}$/.test(value);
const digest=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
const owner=value=>typeof value==='string'&&/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(value);
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)
    &&Object.keys(value).sort().join('\0')===[...keys].sort().join('\0');
const safePath=/^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))(?!.*\\)(?!.*\/\/)[A-Za-z0-9._@+-]+(?:\/[A-Za-z0-9._@+-]+)*$/;
const bytewise=(a,b)=>Buffer.from(a).compare(Buffer.from(b));
const covers=(root,path)=>root==='.'||path===root||path.startsWith(`${root}/`);
const sum=(rows,field)=>rows.reduce((total,row)=>total+(row[field]??0),0);

export function normalizeSourcePaths(value){
    if(!Array.isArray(value)||value.length===0||value.length>256)
        throw new Error('sourcePaths must be a nonempty list of at most 256 paths');
    const paths=[];
    for(const path of value){
        if(typeof path!=='string'||(path!=='.'&&!safePath.test(path)))
            throw new Error('each sourcePaths entry must be . or a safe relative path');
        if(paths.includes(path))throw new Error(`sourcePaths contains a repeated path: ${path}`);
        paths.push(path);
    }
    const sorted=[...paths].sort(bytewise);
    if(JSON.stringify(paths)!==JSON.stringify(sorted))
        throw new Error('sourcePaths must use canonical bytewise order');
    for(let i=0;i<paths.length;i++)for(let j=i+1;j<paths.length;j++)
        if(covers(paths[i],paths[j]))throw new Error(`sourcePaths overlap: ${paths[i]} and ${paths[j]}`);
    return paths;
}

export function pathList(value,label){
    if(!Array.isArray(value)||value.some(path=>typeof path!=='string'||!safePath.test(path))
        ||new Set(value).size!==value.length)throw new Error(`Invalid ${label} paths`);
    return [...value].sort((a,b)=>Buffer.from(a).compare(Buffer.from(b)));
}

function parseNumstat(output){
    if(!output)return [];
    return output.split('\0').filter(Boolean).map(record=>{
        const first=record.indexOf('\t'),second=record.indexOf('\t',first+1);
        if(first<1||second<first+2)throw new Error('Invalid git numstat output');
        const add=record.slice(0,first),del=record.slice(first+1,second),path=record.slice(second+1),binary=add==='-'&&del==='-';
        const additions=binary?null:Number(add),deletions=binary?null:Number(del);
        if(!path||(!binary&&(!/^\d+$/.test(add)||!/^\d+$/.test(del)||!Number.isSafeInteger(additions)
            ||!Number.isSafeInteger(deletions))))throw new Error('Invalid git numstat row');
        return {path,additions,deletions,binary};
    });
}

function parseRawDiff(output){
    const map=new Map();
    if(!output)return map;
    const tokens=output.split('\0');
    if(tokens.at(-1)==='')tokens.pop();
    if(tokens.length%2!==0)throw new Error('Invalid git raw diff output');
    for(let i=0;i<tokens.length;i+=2){
        const meta=tokens[i],path=tokens[i+1];
        const m=/^:(\d{6}) (\d{6}) ([0-9a-f]{40,}) ([0-9a-f]{40,}) [A-Z0-9]+$/.exec(meta);
        if(!m||!path)throw new Error('Invalid git raw diff record');
        map.set(path,{oldMode:m[1],newMode:m[2],oldOid:m[3],newOid:m[4]});
    }
    return map;
}

function summarize(rows){return {files:rows.length,textFiles:rows.filter(row=>!row.binary).length,
    binaryFiles:rows.filter(row=>row.binary).length,additions:sum(rows,'additions'),deletions:sum(rows,'deletions')};}

export async function buildChangeReport({repository,owner:submissionOwner,repositoryName,submissionCommit,kitManifestSha256,
    phase1Baseline=null,adapter=null,sourcePaths=null,dependencyPaths=null,reflection=undefined,
    extensionPaths=[],organizerSuppliedPaths=undefined,upstreamTemplate,kitFileSha256s=[],legacyManifest=null}) {
    if(!owner(submissionOwner)||typeof repositoryName!=='string'
        ||!repositoryName.toLowerCase().startsWith(`${submissionOwner.toLowerCase()}/`)
        ||!commit(submissionCommit)||!digest(kitManifestSha256))throw new Error('Invalid change-report identity');
    const kitHashes=new Set();
    for(const item of kitFileSha256s){
        if(!digest(item))throw new Error('Invalid kit file digest for change report');
        kitHashes.add(item);
    }
    const root=await realpath(repository),
        git=async args=>(await run('git',['-C',root,...args],{encoding:'utf8',maxBuffer:64*1024*1024})).stdout,
        gitBytes=async args=>(await run('git',['-C',root,...args],{encoding:'buffer',maxBuffer:64*1024*1024})).stdout,
        resolveCommit=async(value,label)=>{
            try{return (await git(['rev-parse','--verify',`${value}^{commit}`])).trim();}
            catch{throw new Error(`${label} does not resolve to a commit`);}},
        resolved=await resolveCommit(submissionCommit,'Submission');
    if(resolved!==submissionCommit)throw new Error('Submission commit does not resolve exactly');
    const hasManifest=Boolean(legacyManifest),manifestBytes=legacyManifest?.bytes??null;
    let manifest;
    if(hasManifest){
        manifest=legacyManifest.manifest;
        if(phase1Baseline!==null&&manifest.phase1Baseline!==phase1Baseline)
            throw Object.assign(new Error('Declared phase1Baseline does not match organizer roster'),{code:'invalid-submission'});
    }else{
        if(!commit(phase1Baseline))throw new Error('Phase I baseline commit SHA is required');
        const resolvedAdapter=adapter??'phase2-adapter.mjs';
        if(typeof resolvedAdapter!=='string'||!safePath.test(resolvedAdapter))throw new Error('Invalid adapter path');
        const resolvedReflection=reflection===undefined?'REFLECTION.md':reflection;
        if(resolvedReflection!==null&&(typeof resolvedReflection!=='string'||!safePath.test(resolvedReflection)))
            throw new Error('Invalid reflection path');
        let declaredSources=null;
        if(sourcePaths===null){
            let hasPackageJson=false;
            try{await git(['cat-file','-e',`${submissionCommit}:package.json`]);hasPackageJson=true;}
            catch{hasPackageJson=false;}
            if(hasPackageJson){
                declaredSources=parsePackagePhase2Sources(await git(['show',`${submissionCommit}:package.json`]));
            }
        }
        const resolvedSourcePaths=declaredSources!==null
            ?expandRuntimeSourcePaths(declaredSources,{adapter:resolvedAdapter,hasPackageJson:false,hasPhase2Directory:false})
            :normalizeSourcePaths(sourcePaths??['.']);
        manifest={
            phase1Baseline,
            adapter:resolvedAdapter,
            sourcePaths:resolvedSourcePaths,
            dependencyPaths:pathList(dependencyPaths??[],'dependency'),
            reflection:resolvedReflection,
            hasPackagePhase2:declaredSources!==null,
            explicitlySelectedPackageJson:declaredSources?.some(rootPath=>covers(rootPath,'package.json'))??false,
        };
    }
    const baseline=await resolveCommit(manifest.phase1Baseline,'Phase I baseline');
    if(baseline!==manifest.phase1Baseline)throw new Error('Phase I baseline does not resolve exactly');
    try{await git(['merge-base','--is-ancestor',baseline,submissionCommit]);}
    catch{throw new Error('Phase I baseline is not an ancestor of the submission');}
    const effectiveOrganizer=organizerSuppliedPaths===undefined?(hasManifest?[]:['phase2']):organizerSuppliedPaths;
    const extensions=pathList(extensionPaths,'extension'),organizer=pathList(effectiveOrganizer,'organizer-supplied');
    const manifestPaths=[...(hasManifest?[legacyManifest.path]:[]),
        ...(manifest.hasPackagePhase2&&!manifest.explicitlySelectedPackageJson?['package.json']:[]),
        'phase2-participant.json'];
    const explicit=[['adapter',[manifest.adapter]],['dependency',manifest.dependencyPaths],['extension',extensions],
        ['organizer-supplied',organizer],['manifest',manifestPaths],
        ['reflection',manifest.reflection?[manifest.reflection]:[]]];
    for(let i=0;i<explicit.length;i++)for(let j=i+1;j<explicit.length;j++)for(const left of explicit[i][1])for(const right of explicit[j][1])
        if(covers(left,right)||covers(right,left))throw new Error(`Change categories overlap: ${explicit[i][0]} and ${explicit[j][0]}`);
    const command=['git','diff','--numstat','--no-renames','-z',baseline,submissionCommit,'--'],
        rows=parseNumstat(await git(command.slice(1))),
        rawMap=parseRawDiff(await git(['diff','--raw','--no-renames','--abbrev=40','-z',baseline,submissionCommit,'--']));
    const readBlob=async oid=>(!oid||/^0+$/.test(oid))?null:gitBytes(['cat-file','-p',oid]);
    const explicitCategory=path=>{
        if(organizer.some(root=>covers(root,path)))return 'organizer-supplied';
        if(extensions.some(root=>covers(root,path)))return 'extension';
        if(manifest.dependencyPaths.some(root=>covers(root,path)))return 'dependency';
        if(path===manifest.adapter)return 'adapter';
        if(manifestPaths.includes(path))return 'manifest';
        if(path===manifest.reflection)return 'reflection';
        return null;
    };
    const files=[],scoredSet=new Set(SCORED_CHANGE_CATEGORIES);
    if (hasManifest) upstreamTemplate = null;
    let addedNormalizedBytes=0,deletedNormalizedBytes=0;
    for(const row of rows){
        const raw=rawMap.get(row.path);
        let category=explicitCategory(row.path),afterBytes=null;
        if(category===null){
            const pathHash=sha256Bytes(row.path);
            if(upstreamTemplate&&raw?.newMode==='160000'
                &&upstreamTemplate.gitlinks.get(pathHash)===raw.newOid){
                category='organizer-supplied';
            }else if(raw&&raw.newMode!=='160000'&&!/^0+$/.test(raw.newOid)
                &&(kitHashes.size>0||upstreamTemplate?.files.has(pathHash))){
                afterBytes=await readBlob(raw.newOid);
                const afterHash=sha256Bytes(afterBytes);
                if(kitHashes.has(afterHash)||upstreamTemplate?.files.get(pathHash)===afterHash){
                    category='organizer-supplied';
                }
            }
            if(category===null)category='engine';
        }
        const selected=manifest.sourcePaths.some(root=>covers(root,row.path));
        files.push({...row,category,selected});
        if(selected&&scoredSet.has(category)&&raw){
            const beforeBytes=(raw.oldMode!=='160000'&&!/^0+$/.test(raw.oldOid))?await readBlob(raw.oldOid):null;
            if(afterBytes===null&&raw.newMode!=='160000'&&!/^0+$/.test(raw.newOid))afterBytes=await readBlob(raw.newOid);
            const delta=computeFileNormalizedDelta({path:row.path,beforeBytes,afterBytes,binary:row.binary});
            addedNormalizedBytes+=delta.addedNormalizedBytes;
            deletedNormalizedBytes+=delta.deletedNormalizedBytes;
        }
    }
    const categories={};
    for(const id of ['engine','adapter','extension','dependency','organizer-supplied','manifest','reflection'])
        categories[id]=summarize(files.filter(row=>row.category===id));
    const weightedDeltaBytes=addedNormalizedBytes+DELETION_WEIGHT*deletedNormalizedBytes;
    const codeDelta={
        scoredCategories:[...SCORED_CHANGE_CATEGORIES],
        fullCreditBytes:FULL_CREDIT_DELTA_BYTES,
        sizeExponent:SIZE_EXPONENT,
        deletionWeight:DELETION_WEIGHT,
        addedNormalizedBytes,
        deletedNormalizedBytes,
        weightedDeltaBytes,
        rawPoints:scoreCodeDelta(weightedDeltaBytes),
    };
    const body={format:'mazes-phase2-change-report-3',submission:{owner:submissionOwner,repository:repositoryName,commit:submissionCommit},phase1Baseline:baseline,
        submissionManifestSha256:hasManifest?hash(manifestBytes):'0'.repeat(64),kitManifestSha256,diffCommand:command,
        classification:{adapter:manifest.adapter,extensions,dependencies:manifest.dependencyPaths,
            organizerSupplied:organizer},totals:summarize(files),
        selectedSource:summarize(files.filter(row=>row.selected)),outsideSelectedSource:summarize(files.filter(row=>!row.selected)),
        categories,codeDelta,files};
    return {...body,reportSha256:hash(JSON.stringify(body))};
}

export function validateChangeReport(value){
    const top=['format','submission','phase1Baseline','submissionManifestSha256','kitManifestSha256','diffCommand',
        'classification','totals','selectedSource','outsideSelectedSource','categories','codeDelta','files','reportSha256'],
        categoryIds=['engine','adapter','extension','dependency','organizer-supplied','manifest','reflection'];
    if(!exact(value,top)||value.format!=='mazes-phase2-change-report-3'
        ||!exact(value.submission,['owner','repository','commit'])||!owner(value.submission.owner)
        ||typeof value.submission.repository!=='string'
        ||!value.submission.repository.toLowerCase().startsWith(`${value.submission.owner.toLowerCase()}/`)
        ||!commit(value.submission.commit)
        ||!commit(value.phase1Baseline)||!digest(value.submissionManifestSha256)||!digest(value.kitManifestSha256)
        ||!digest(value.reportSha256)||!Array.isArray(value.files)||!Array.isArray(value.diffCommand))
        throw new Error('Invalid Phase II change report');
    const {reportSha256,...body}=value;if(hash(JSON.stringify(body))!==reportSha256)
        throw new Error('Phase II change report digest mismatch');
    if(JSON.stringify(value.diffCommand)!==JSON.stringify(['git','diff','--numstat','--no-renames','-z',
        value.phase1Baseline,value.submission.commit,'--'])
        ||!exact(value.classification,['adapter','extensions','dependencies','organizerSupplied'])
        ||typeof value.classification.adapter!=='string'
        ||!['extensions','dependencies','organizerSupplied'].every(key=>Array.isArray(value.classification[key])))
        throw new Error('Invalid Phase II change-report method');
    const seen=new Set();for(const row of value.files){
        if(!exact(row,['path','additions','deletions','binary','category','selected'])||typeof row.path!=='string'||!row.path
            ||seen.has(row.path)||!categoryIds.includes(row.category)||typeof row.selected!=='boolean'
            ||typeof row.binary!=='boolean'||(row.binary?(row.additions!==null||row.deletions!==null)
                :(!Number.isSafeInteger(row.additions)||row.additions<0||!Number.isSafeInteger(row.deletions)||row.deletions<0)))
            throw new Error('Invalid Phase II change-report file row');
        seen.add(row.path);
    }
    if(!exact(value.categories,categoryIds)||JSON.stringify(value.totals)!==JSON.stringify(summarize(value.files))
        ||JSON.stringify(value.selectedSource)!==JSON.stringify(summarize(value.files.filter(row=>row.selected)))
        ||JSON.stringify(value.outsideSelectedSource)!==JSON.stringify(summarize(value.files.filter(row=>!row.selected)))
        ||categoryIds.some(id=>JSON.stringify(value.categories[id])!==JSON.stringify(summarize(value.files.filter(row=>row.category===id)))))
        throw new Error('Phase II change-report totals disagree with file rows');
    const hasScoredFiles=SCORED_CHANGE_CATEGORIES.some(id=>value.categories[id].files>0);
    validateCodeDelta(value.codeDelta,{hasScoredFiles});
    return value;
}