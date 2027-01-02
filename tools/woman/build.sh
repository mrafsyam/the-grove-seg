#!/bin/sh
# The woman of the character maker from nothing: sh tools/woman/build.sh [work folder]. See README.md. About two minutes.
set -e; T=$(cd "$(dirname "$0")" && pwd); W=${1:-/tmp/woman}; mkdir -p "$W/out"; cd "$W"
do_() { echo "$*"; f=$1; shift; python3 "$T/$f.py" "$@" > "$f.log" 2>&1 || { tail -n 5 "$f.log"; exit 1; }; }
node "$T/measure.mjs" "$W"                        # her joints, and the trousers the shirt has to hide
do_ head2; do_ faces faces.png; do_ hair          # the lids, the twelve faces, the combed hair
do_ torso; do_ limbs; node "$T/inverse.mjs" "$W"  # her body, the shirt that hangs on it, what each point follows
do_ bakeher; do_ pack; cp out/her.js out/her.webp out/her-r.webp out/her-hair.webp "$T/../../src/man/"; ls -l out
