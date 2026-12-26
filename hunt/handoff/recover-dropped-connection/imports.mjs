// Does import() refetch after a failure? cut|404, in the module itself or in what it imports, with and without a modulepreload first.
import http from 'node:http'; import * as pw from '@playwright/test'
let bad='',kind='cut',hits=[]
const s=http.createServer((q,r)=>{const u=q.url;hits.push(u);if(u.split('?')[0]===bad){if(kind==='cut')return q.socket.destroy();if(kind==='partial'){r.writeHead(200,{'content-type':'text/javascript','content-length':500,'cache-control':'public,max-age=31536000,immutable'});r.write('export const x=1;');return setTimeout(()=>q.socket.destroy(),50)}r.writeHead(404,{'content-type':'text/html'});return r.end('no')}
 if(u.startsWith('/a.js')){r.writeHead(200,{'content-type':'text/javascript'});return r.end('import {b} from "./b.js";export const a=b')}
 if(u.startsWith('/b.js')){r.writeHead(200,{'content-type':'text/javascript'});return r.end('export const b=7')}
 r.writeHead(200,{'content-type':'text/html'});r.end(u.includes('pre')?'<link rel="modulepreload" href="/a.js"><link rel="modulepreload" href="/b.js"><p>x':'<p>x')}).listen(7431)
for(const e of ['chromium','webkit']){const b=await pw[e].launch(),v=b.version()
 for(const pre of ['','pre'])for(kind of ['cut','partial','404'])for(const f of ['/a.js','/b.js']){const p=await b.newPage();bad=f;hits=[];await p.goto('http://localhost:7431/'+pre);await p.waitForTimeout(300)
  const go=()=>p.evaluate(()=>import('/a.js').then(m=>'ok'+m.a,e=>'FAIL '+e.message.slice(0,50)))
  const r1=await go();const n1=hits.filter(h=>h===f).length;const r2=await go();const n2=hits.filter(h=>h===f).length;bad='';const r3=await go();const n3=hits.filter(h=>h===f).length
  const r4=await p.evaluate(()=>import('/a.js?again').then(m=>'ok'+m.a,e=>'FAIL'))
  console.log(e,v,pre||'plain',kind,f,'|',r1,n1,'| again while bad',r2,n2,'| server ok',r3,n3,'| ?query',r4);await p.close()}
 await b.close()}
s.close();process.exit()
