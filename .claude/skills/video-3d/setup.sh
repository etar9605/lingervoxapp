#!/bin/bash
# setup.sh WORK_DIR : copies this skill out of the repository, fetches the meadow and builds the scene.
set -e; here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1"; cd "$1"
[ -d anime-meadow ] || { git clone -q https://github.com/andrewtdiz/anime-meadow; git -C anime-meadow checkout -q 2b8ebe1bd25abede1ca88bc25ca9e80ad8ca8ce7; }
mkdir -p web; cp "$here"/*.{js,cjs,mjs,sh,html} web/; cd web
[ -f package.json ] || npm init -y >/dev/null; npm i --silent three@0.184.0 esbuild
node build.mjs
