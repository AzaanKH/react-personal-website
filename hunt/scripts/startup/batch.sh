M=../measure.sh
echo == menu today; $M node run.mjs n=5 nets=4g after=300 pages=/about tap=1; $M node run.mjs n=5 nets=3g after=300 pages=/about tap=1
echo == menu variant; $M node run.mjs n=5 nets=4g after=300 pages=/about tap=1 dist=/private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/startup/variant/dist; $M node run.mjs n=5 nets=3g after=300 pages=/about tap=1 dist=/private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/startup/variant/dist
echo == vendor stall today; $M node run.mjs n=2 nets=4g after=300 wait=20000 pages=/about tap=1 fault=vendor@stall
echo == vendor stall variant; $M node run.mjs n=2 nets=4g after=300 wait=20000 pages=/about tap=1 fault=vendor@stall dist=/private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/startup/variant/dist
echo == css stall today; $M node run.mjs n=2 nets=4g after=300 wait=30000 pages=/about fault='.css$@stall'
echo == css stall variant2; $M node run.mjs n=5 nets=4g after=300 wait=30000 pages=/about fault='.css$@stall' dist=/private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/startup/variant2/dist
echo == normal variant2; $M node run.mjs n=5 nets=4g after=300 pages=/about dist=/private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/startup/variant2/dist
echo == fonts fail LCP; $M node run.mjs n=5 nets=4g after=300 pages=/ fault=fonts/@fail
echo DONE
