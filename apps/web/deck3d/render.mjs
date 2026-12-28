// Draws src/pile/deck.webp from scene.js: node apps/web/deck3d/render.mjs [dark|silver] [out.webp] (needs ffmpeg and playwright's headless Chrome)
import { spawn, execFileSync } from 'node:child_process'; import { writeFileSync, mkdtempSync, globSync } from 'node:fs'; import os from 'node:os';
const M=import.meta.dirname+'/../../..', finish=process.argv[2]||'dark', out=process.argv[3]||import.meta.dirname+'/../src/pile/deck.webp', here=mkdtempSync(os.tmpdir()+'/deck');
execFileSync(M+'/node_modules/.bin/esbuild',[import.meta.dirname+'/scene.js','--bundle','--format=iife',`--define:FINISH="${finish}"`,'--outfile='+here+'/b.js','--log-level=error'],{stdio:'inherit'});
writeFileSync(here+'/p.html','<!doctype html><meta charset=utf-8><script src=b.js></script>');
const bin=globSync(os.homedir()+'/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell')[0];
const ch=spawn(bin,['--remote-debugging-port=0','--mute-audio','--user-data-dir='+here+'/prof','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','about:blank']);
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\S+/);if(m)r(m[0])})});
const page=(await(await fetch(`http://127.0.0.1:${new URL(url).port}/json`)).json()).find(t=>t.type==='page');
const ws=new WebSocket(page.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r); let id=0; const w={}; ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id)w[m.id]?.(m.result);else if(m.method==='Runtime.exceptionThrown')console.log(m.params.exceptionDetails.exception?.description);else if(m.method==='Runtime.consoleAPICalled')console.log(m.params.args.map(a=>a.value).join(' ').slice(0,300))};
const cmd=(method,params={})=>new Promise(r=>{w[++id]=r;ws.send(JSON.stringify({id,method,params}))}), ev=async e=>{const r=await cmd('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)console.log(r.exceptionDetails.exception?.description);return r.result?.value};
await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Page.navigate',{url:'file://'+here+'/p.html'});await new Promise(r=>setTimeout(r,1200)); console.log(await ev('ready'));
writeFileSync(here+'/deck.png',Buffer.from(await ev('shot(240)'),'base64'));
// the player's square (593 units at x 134, y 94), plus the knob's 7 units on its left; 2 px a unit
execFileSync('ffmpeg',['-loglevel','error','-y','-i',here+'/deck.png','-vf','crop=1200:1186:254:188','-c:v','libwebp','-quality','88',out]); ch.kill(); process.exit(0);
