cd "$(dirname "$0")"; . ./env.sh; L=../measure.sh
$L node run.mjs --port 5602 --n 5 --cpu 4 --phone
$L node run.mjs --port 5602 --n 5 --cpu 6 --phone
$L node run.mjs --port 5602 --n 5 --cpu 4 --phone --url /room
$L node run.mjs --port 5602 --n 5 --url /room
$L node run.mjs --port 5602 --n 5 --cpu 4 --phone --look anime
$L node run.mjs --port 5602 --n 5 --gpu soft --wait 10000
$L node run.mjs --port 5602 --n 3 --gpu soft --cpu 4 --phone --wait 15000
$L node run.mjs --port 5602 --n 1 --cpu 4 --phone --trace
$L node run.mjs --port 5602 --n 1 --gpu soft --cpu 4 --phone --trace --wait 15000
$L node run.mjs --port 5601 --n 1 --cpu 4 --phone --prof home-phone4.cpuprofile
$L node run.mjs --port 5601 --n 1 --cpu 4 --phone --url /room --prof room-phone4.cpuprofile
echo DONE
