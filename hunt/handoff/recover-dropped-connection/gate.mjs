// Gate: wait on fresh modulepreload links for every file, then import. Slow server (700ms per file) so preloads are in flight when the gate starts.
import http from 'node:http'; import * as pw from '@playwright/test'
let bad=[],hits=[]
const src={'/a.js':'import {b} from "./b.js";import {d} from "./d.js";export const a=b+d','/b.js':'import {c} from "./c.js";export const b=c','/c.js':'export const c=7','/d.js':'import {c} from "./c.js";export const d=c'},F=Object.keys(src)
http.createServer((q,r)=>{hits.push(q.url);if(bad.includes(q.url))return setTimeout(()=>q.socket.destroy(),200);if(src[q.url])return setTimeout(()=>{r.writeHead(200,{'content-type':'text/javascript','cache-control':'public,max-age=31536000,immutable'});r.end(src[q.url])},700);r.writeHead(200,{'content-type':'text/html'});r.end(F.map(f=>`<link rel="modulepreload" crossorigin fetchpriority="low" href="${f}">`).join('')+'<p>x')}).listen(7433)
const gate=F=>Promise.all(F.map(href=>new Promise((ok,no)=>{const l=document.createElement('link');l.rel='modulepreload';l.crossOrigin='';l.href=href;l.onload=ok;l.onerror=()=>{l.remove();no(new Error(href))};document.head.append(l)})))
await Promise.all(['chromium','webkit'].map(async e=>{const b=await pw[e].launch();const log=[]
 return [e,b]})).then(async l=>{for(const [e,b] of l){for(const set of [[],['/a.js'],['/b.js'],['/c.js'],['/b.js','/c.js'],F])for(const late of [0,2500]){const p=await b.newPage();bad=set;hits=[];await p.goto('http://localhost:7433/',{waitUntil:'commit'});await p.waitForTimeout(late+50)
  await p.evaluate(`window.gate=${gate}`)
  const go=()=>p.evaluate(F=>{const t=performance.now();return gate(F).then(()=>import('/a.js')).then(m=>'ok'+m.a,()=>'FAIL').then(r=>r+'@'+Math.round(performance.now()-t))},F)
  const r=[await go()];if(set.length)r.push(await go());bad=[];r.push(await go());r.push(await go())
  console.log(e,'lost',set.join()||'-','gate',late?'after preloads':'in flight','|',r.join(' '),'| hits',F.map(f=>f+hits.filter(h=>h===f).length).join(' '));await p.close()}
 await b.close()}});process.exit()
