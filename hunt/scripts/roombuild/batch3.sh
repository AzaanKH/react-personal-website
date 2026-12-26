cd "$(dirname "$0")"; . ./env.sh; L=../measure.sh
$L node run.mjs --cold --port 5602 --n 1 --trace --wait 9000 --shot a.png
$L node run.mjs --cold --port 5603 --n 1 --trace --wait 9000 --shot b.png
$L node run.mjs --cold --port 5603 --n 1 --cpu 4 --phone --prof b.cpuprofile --wait 3000 --raw
for p in 5602 5603; do $L node run.mjs --cold --port $p --n 5 --cpu 4 --phone --url /room --wait 4000; done
for p in 5602 5603; do $L node run.mjs --port $p --n 5 --cpu 4 --phone --wait 3000; done
echo DONE
