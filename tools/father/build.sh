#!/bin/sh
# Father from nothing: sh tools/father/build.sh [work folder]. See README.md. About five minutes on four cores.
set -e; T=$(cd "$(dirname "$0")" && pwd); W=${1:-/tmp/father}; mkdir -p "$W/out"; cd "$W"; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 NUMBA_NUM_THREADS=1
do_() { echo "$*"; f=$1; shift; python3 "$T/$f.py" "$@" > "$f$1.log" 2>&1 || { tail -n 5 "$f$1.log"; exit 1; }; }
if [ "$2" != paint ]; then
do_ body; do_ teeth; do_ head                     # his body, his teeth and his head, from the MakeHuman base
do_ shoe; do_ jeans2; do_ collar; cp shirt0.npz shirt0_raw.npz; do_ lowarm; do_ side
do_ pack; do_ straps                              # what he wears and carries, draped on him
do_ lowhair                                     # the hair as one combed volume, and its light shell
do_ faces; do_ faceuv; do_ lowhead                # the twelve faces, and the head laid flat
do_ low2 shirt; do_ low2 jeans; do_ low pack; do_ low shoe; do_ lowstraps   # the light meshes
fi
do_ packuv                                        # everything on one sheet
for i in 0 1 2 3; do python3 "$T/bakehead.py" strands $i > strands$i.log 2>&1 & done; wait
for p in head hair arm shirt jeans pack straps shoe; do ( case $p in head|hair) python3 "$T/bakehead.py" $p;; *) python3 "$T/bake.py" $p;; esac > bake_$p.log 2>&1 && python3 "$T/compose.py" ao $p > ao_$p.log 2>&1 || { echo "$p went wrong"; tail -n 3 bake_$p.log; } ) & done; wait
do_ compose sheets; do_ export; cp out/father.js out/father.webp out/father-n.jpg out/father-r.webp "$T/../../src/man/"; ls -l out
