import fs from 'node:fs'
const g=JSON.parse(fs.readFileSync(process.argv[2]+'/src/data/interests.json')).games.filter(x=>x.cover)
const dim=b=>{for(let i=2;i<b.length;){const m=b[i+1],l=b.readUInt16BE(i+2);if(m>=0xc0&&m<=0xc3)return[b.readUInt16BE(i+7),b.readUInt16BE(i+5)];i+=2+l}}
let s=0,l=0;await Promise.all(g.map(async x=>{const r=await Promise.all(['t_cover_big','t_cover_big_2x'].map(async t=>{const r=await fetch(`https://images.igdb.com/igdb/image/upload/${t}/${x.cover}.jpg`);return r.ok?Buffer.from(await r.arrayBuffer()):null}));if(!r[0]||!r[1])return console.log('MISSING',x.title);const [a,b]=r.map(dim);s+=r[0].length;l+=r[1].length;if(a[0]*2!==b[0]||Math.abs(a[1]*2-b[1])>2)console.log('shape',x.title,a,b)}))
console.log(g.length,'covers small',s,'large',l,(l/s).toFixed(2))
