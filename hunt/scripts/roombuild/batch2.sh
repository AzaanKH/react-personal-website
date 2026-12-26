cd "$(dirname "$0")"; . ./env.sh; L=../measure.sh
for cfg in "--n 5" "--n 5 --cpu 4 --phone"; do for p in 5602 5603; do echo "## $p $cfg"; $L node run.mjs --cold --port $p $cfg --raw --wait 5000; done; done
$L node run.mjs --cold --port 5602 --n 1 --trace --wait 5000
$L node run.mjs --cold --port 5603 --n 1 --trace --wait 5000 --shot b.png
echo DONE
