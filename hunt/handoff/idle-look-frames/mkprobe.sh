#!/bin/sh
# mkprobe.sh <repo> <out> : builds a copy of the working tree with window.__room exposed.
# px.mjs and stale.mjs need it. Then: cd <out> && node scripts/serve-dist.js --port 5612
set -e
repo=$(cd "$1" && pwd); mkdir -p "$2"; out=$(cd "$2" && pwd)
rsync -a --delete --exclude .git --exclude node_modules --exclude dist --exclude test-results --exclude playwright-report "$repo/" "$out/"
ln -sfn "$repo/node_modules" "$out/node_modules"
cd "$out"
python3 - <<'P'
p='src/studio/camera.js'; s=open(p).read()
a="  looks.set(look)\n  illuminate()\n  attach()"
assert a in s
s=s.replace(a,a+"\n  window.__room = { draw, renderer, looks, room, current, target, get idle() { return idleFrame } }",1)
open(p,'w').write(s)
P
npx vite build
