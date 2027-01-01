#!/bin/bash
# go.sh NAME TILE shots... : build fast, export, photograph, join
n=$1 t=$2; shift 2; python3 build.py ${Q:-fast} | grep -vE "px/mm|unwrapped|saved|painted" && python3 vrm.py && rm -f pic/$n*.jpg && timeout 110 node shoot.cjs $n "$@" && montage $(ls -v pic/$n*.jpg) -tile $t -geometry ${G:-660x}+2+2 $n.jpg
