// Shaped TCP proxy: LISTEN TARGET CTL kbps rttms. Whole link shares one down bucket. /cut destroys sockets and refuses; /ok restores; /stall black-holes.
import net from 'node:net'; import http from 'node:http'
const [L,T,C,K,R]=process.argv.slice(2).map(Number);let mode='ok';const S=new Set();let free=0
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function down(src,dst){try{for await(const buf of src)for(let i=0;i<buf.length;i+=1460){const c=buf.subarray(i,i+1460);while(mode==='stall')await sleep(50);const now=performance.now();free=Math.max(free,now)+c.length*8/K;const d=free-now;if(d>4)await sleep(d);setTimeout(()=>dst.destroyed||dst.write(c),R/2)}}catch{}setTimeout(()=>dst.destroy(),R/2+50)}
net.createServer({pauseOnConnect:true},async a=>{if(mode==='cut')return a.destroy();a.on('error',()=>{});await sleep(R);const b=net.connect({port:T,host:'127.0.0.1',highWaterMark:16384});for(const s of [a,b]){S.add(s);s.setNoDelay();s.on('error',()=>{});s.on('close',()=>{S.delete(s);if(s===a)b.destroy()})}
 a.on('data',c=>setTimeout(()=>b.destroyed||b.write(c),R/2));a.resume();down(b,a)}).listen(L,'127.0.0.1')
http.createServer((q,r)=>{mode=q.url.slice(1);if(mode==='cut')for(const s of S)s.destroy();r.end(mode)}).listen(C)
