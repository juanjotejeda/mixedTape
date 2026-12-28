// Draws src/pile/tape-{in,hub,drive,solid,shell,glass,label}.webp from scene.js, and the server's copies for the link pictures: node apps/web/cass3d/render.mjs [outdir]
// The sticker, the wheels and the coloured plastic come from the old cassette photo (cass3d/original.webp). Needs ffmpeg and playwright's headless Chrome.
import { spawn, execFileSync } from 'node:child_process'; import { writeFileSync, mkdtempSync, mkdirSync, globSync } from 'node:fs'; import os from 'node:os';
const M=import.meta.dirname+'/../../..', out=process.argv[2]||M+'/apps/web/src/pile', srv=process.argv[2]||M+'/apps/server/src', here=mkdtempSync(os.tmpdir()+'/cass'); mkdirSync(out,{recursive:true});
execFileSync(M+'/node_modules/.bin/esbuild',[import.meta.dirname+'/scene.js','--bundle','--format=iife','--loader:.webp=dataurl',`--alias:PHOTO=${import.meta.dirname}/original.webp`,'--outfile='+here+'/b.js','--log-level=error'],{stdio:'inherit'});
writeFileSync(here+'/p.html','<!doctype html><meta charset=utf-8><script src=b.js></script>');
const bin=globSync(os.homedir()+'/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell')[0];
const ch=spawn(bin,['--remote-debugging-port=0','--mute-audio','--user-data-dir='+here+'/prof','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','about:blank']);
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\S+/);if(m)r(m[0])})});
const page=(await(await fetch(`http://127.0.0.1:${new URL(url).port}/json`)).json()).find(t=>t.type==='page');
const ws=new WebSocket(page.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r); let id=0; const w={}; ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id)w[m.id]?.(m.result);else if(m.method==='Runtime.exceptionThrown')console.log(m.params.exceptionDetails.exception?.description)};
const cmd=(method,params={})=>new Promise(r=>{w[++id]=r;ws.send(JSON.stringify({id,method,params}))}), ev=async e=>{const r=await cmd('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)console.log(r.exceptionDetails.exception?.description);return r.result?.value};
await cmd('Runtime.enable');await cmd('Page.navigate',{url:'file://'+here+'/p.html'});for(let i=0;i<40&&!(await ev('window.ready'));i++)await new Promise(r=>setTimeout(r,200));
for(const n of ['in','hub','drive','solid','shell','glass','label']){const f=`${here}/${n}.png`;writeFileSync(f,Buffer.from(await ev(`layer('${n}',128)`),'base64'));
 execFileSync('ffmpeg',['-loglevel','error','-y','-i',f,'-c:v','libwebp','-quality',n==='shell'?'76':'88',`${out}/tape-${n}.webp`]);
 if(!['hub','drive'].includes(n))execFileSync('ffmpeg',['-loglevel','error','-y','-i',f,'-vf','scale=998:613:flags=lanczos'+(n==='glass'?",format=rgba,lut=a='round(val/17)*17'":''),'-c:v','libwebp','-quality','80',`${out}/tape-${n}-s.webp`]); // phones, slow connections
 if(n!=='drive')execFileSync('ffmpeg',['-loglevel','error','-y','-i',f,'-vf',n==='hub'?'scale=124:124:flags=lanczos':'scale=640:393:flags=lanczos',`${srv}/tape-${n}.png`]);}
ch.kill(); process.exit(0);
