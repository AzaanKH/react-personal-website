cd "$(dirname "$0")"; . ./env.sh; L=../measure.sh
$L node runlog.mjs --cold --port 5604 --n 1 --patch progs.js --wait 3000 | grep -E "^LT|USE|LINK|ctx" | cut -c1-240
$L node run.mjs --cold --port 5604 --n 1 --cpu 4 --phone --prof c.cpuprofile --wait 3000 --raw --shot c.png
$L sh -c 'node run.mjs --cold --port 5602 --n 5 --cpu 4 --phone --wait 3000; node run.mjs --cold --port 5604 --n 5 --cpu 4 --phone --wait 3000 --raw'
$L sh -c 'node run.mjs --cold --port 5602 --n 5 --wait 3000;node run.mjs --cold --port 5604 --n 5 --wait 3000 --raw'
$L sh -c 'node run.mjs --port 5602 --n 5 --cpu 4 --phone --wait 3000; node run.mjs --port 5604 --n 5 --cpu 4 --phone --wait 3000'
$L sh -c 'node run.mjs --cold --port 5602 --n 5 --cpu 4 --phone --url /room --wait 3000; node run.mjs --cold --port 5604 --n 5 --cpu 4 --phone --url /room --wait 3000'
$L sh -c 'node run.mjs --cold --port 5602 --n 5 --gpu soft --wait 6000; node run.mjs --cold --port 5604 --n 5 --gpu soft --wait 6000'
echo DONE
