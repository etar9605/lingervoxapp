#!/bin/bash
# setup.sh WORK_DIR : copies this skill out of the repository and builds the sample scene.
set -e; here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1/site"; cp "$here"/*.{js,cjs,mjs,sh,py} "$1"; cd "$1"
[ -f package.json ] || npm init -y >/dev/null; npm i --silent three@0.184.0 esbuild
python3 -c "import numpy" 2>/dev/null || pip install -q numpy
node build.mjs
