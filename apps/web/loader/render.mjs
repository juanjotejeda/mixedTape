// Remakes src/pile/loader.avif's frames: node render.mjs 45 64 <outdir> [only these frames, 0,8,16]
// then, in <outdir>:
// ffmpeg -framerate 15 -i %03d.png -filter_complex "[0]scale=320:-1:flags=lanczos,format=rgba,split[a][b];[a]format=rgb24,scale=out_color_matrix=bt709:out_range=pc,format=yuv420p,setparams=range=pc:color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709[c];[b]alphaextract,format=gray,setparams=range=pc:colorspace=bt709[m]" -map "[c]" -map "[m]" -c:v libaom-av1 -crf 34 -b:v 0 -cpu-used 6 -g 90 -loop 0 loader.avif
import { spawn, execFileSync } from 'node:child_process'; import { writeFileSync, mkdirSync, mkdtempSync, globSync } from 'node:fs'; import os from 'node:os';
const [,,F,N,out,list]=process.argv, M=import.meta.dirname+'/../../..', here=mkdtempSync(os.tmpdir()+'/loader'); mkdirSync(out,{recursive:true});
const font=globSync(M+'/node_modules/@fontsource/indie-flower/files/*latin-400-normal.woff2').find(f=>!f.includes('ext'));
execFileSync(M+'/node_modules/.bin/esbuild',[import.meta.dirname+'/scene.js','--bundle','--format=iife','--loader:.webp=dataurl','--loader:.woff2=dataurl',`--alias:PHOTO=${M}/apps/web/src/pile/cassette-photo.webp`,`--alias:FONT=${font}`,'--outfile='+here+'/b.js','--log-level=error'],{stdio:'inherit'});
writeFileSync(here+'/p.html','<!doctype html><meta charset=utf-8><script src=b.js></script>');
const bin=globSync(os.homedir()+'/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell')[0];
const ch=spawn(bin,['--remote-debugging-port=0','--mute-audio','--user-data-dir='+here+'/prof','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','about:blank']);
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\S+/);if(m)r(m[0])})});
const page=(await(await fetch(`http://127.0.0.1:${new URL(url).port}/json`)).json()).find(t=>t.type==='page');
const ws=new WebSocket(page.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r); let id=0; const w={}; ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id)w[m.id]?.(m.result);else if(m.method==='Runtime.exceptionThrown')console.log(m.params.exceptionDetails.exception?.description);else if(m.method==='Runtime.consoleAPICalled')console.log(m.params.args.map(a=>a.value).join(' ').slice(0,300))};
const cmd=(method,params={})=>new Promise(r=>{w[++id]=r;ws.send(JSON.stringify({id,method,params}))}), ev=async e=>{const r=await cmd('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)console.log(r.exceptionDetails.exception?.description);return r.result?.value};
await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Page.navigate',{url:'file://'+here+'/p.html'});await new Promise(r=>setTimeout(r,1200)); console.log(await ev('ready'));
const fr=list?list.split(',').map(Number):[...Array(+F).keys()]; const t=Date.now();
for(const i of fr){const b=await ev(`frame(${i},${F},${N})`);if(b)writeFileSync(`${out}/${String(i).padStart(3,'0')}.png`,Buffer.from(b,'base64'))} console.log('done',Date.now()-t,'ms'); ch.kill(); process.exit(0);
