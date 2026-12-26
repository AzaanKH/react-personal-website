import http from 'node:http'; import * as pw from '@playwright/test'
let bad=[],hits=[]
const src={'/a.js':'import {b} from "./b.js";import {d} from "./d.js";export const a=b+d','/b.js':'import {c} from "./c.js";export const b=c','/c.js':'globalThis.n=(globalThis.n||0)+1;export const c=7','/d.js':'import {c} from "./c.js";export const d=c'}
const s=http.createServer((q,r)=>{hits.push(q.url);if(bad.includes(q.url))return q.socket.destroy();r.writeHead(200,{'content-type':src[q.url]?'text/javascript':'text/html'});r.end(src[q.url]||'<p>x')}).listen(7432)
for(const e of ['chromium','webkit']){const b=await pw[e].launch()
 for(const [name,set] of [['c',['/c.js']],['b',['/b.js']],['b+c',['/b.js','/c.js']],['all',['/a.js','/b.js','/c.js','/d.js']]])for(const how of ['plain','together','one by one']){const p=await b.newPage();bad=set;hits=[];await p.goto('http://localhost:7432/')
  const go=()=>p.evaluate(()=>import('/a.js').then(m=>'ok'+m.a,()=>'FAIL'))
  const help=()=>how==='plain'?0:p.evaluate(async one=>{const l=['/a.js','/b.js','/c.js','/d.js'];if(one)for(const u of l)await import(u).catch(()=>{});else await Promise.allSettled(l.map(u=>import(u)))},how!=='together')
  const r=[await go()];await help();r.push(await go());bad=[];for(let i=0;i<3;i++){await help();r.push(await go())}
  console.log(e,'lost',name,'|',how,'|',r.join(' '),'| evaluated',await p.evaluate(()=>globalThis.n));await p.close()}
 await b.close()}
process.exit()
