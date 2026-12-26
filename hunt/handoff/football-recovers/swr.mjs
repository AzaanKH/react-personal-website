import http from 'node:http'; import {createRequire} from 'node:module'
const pw=createRequire(process.env.REPO+'/package.json')('@playwright/test'); const C=process.env.HOME+'/Library/Caches/ms-playwright'
let n=0;const sv=http.createServer((q,r)=>{if(q.url==='/')return r.end('<p>x');r.writeHead(200,{'cache-control':'public, s-maxage=60, stale-while-revalidate=300, stale-if-error=600','content-type':'application/json'});r.end(String(++n))}).listen(0,'127.0.0.1')
await new Promise(r=>sv.once('listening',r))
for(const [k,e] of [['chromium',C+'/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'],['webkit',C+'/webkit-2388/pw_run.sh']])try{const b=await pw[k].launch({executablePath:e,timeout:20000});const p=await b.newPage();await p.goto(`http://127.0.0.1:${sv.address().port}/`);for(const cache of ['default','no-cache']){n=0;const v=[];for(let i=0;i<4;i++){v.push(await p.evaluate(c=>fetch('/d'+c,{cache:c}).then(r=>r.text()),cache));await new Promise(r=>setTimeout(r,2000))}console.log(k,b.version(),cache,'fresh would be 1,2,3,4; got',v.join())}await b.close()}catch(x){console.log(k,x.message.slice(0,150))}
process.exit()
