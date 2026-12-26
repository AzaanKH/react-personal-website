// node serve.mjs <appdir> <port> ; gzip'd, like Netlify
import {pathToFileURL} from 'node:url'; import http from 'node:http'; import zlib from 'node:zlib'
const {createDistServer}=await import(pathToFileURL(process.argv[2]+'/scripts/serve-dist.js'))
const inner=createDistServer(); inner.listen(0,'127.0.0.1',()=>{const p=inner.address().port, cache=new Map()
http.createServer((q,r)=>{const k=q.url; if(cache.has(k)){const [s,h,b]=cache.get(k);r.writeHead(s,h);return r.end(b)}
http.get({port:p,path:q.url,headers:q.headers},x=>{const c=[];x.on('data',d=>c.push(d));x.on('end',()=>{let b=Buffer.concat(c);const h={...x.headers};
if(/javascript|css|html|json|svg|gltf/.test(h['content-type']||'')){b=zlib.gzipSync(b);h['content-encoding']='gzip'} h['content-length']=b.length
if(!k.startsWith('/api'))cache.set(k,[x.statusCode,h,b]);r.writeHead(x.statusCode,h);r.end(b)})})}).listen(+process.argv[3],'127.0.0.1')})
