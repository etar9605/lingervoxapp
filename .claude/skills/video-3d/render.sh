#!/bin/bash
# render.sh WIDTH HEIGHT FRAMES BORN OUT.mp4 : four browsers share the frames, ffmpeg joins them with the sound. BORN = second the bells ring.
set -e; cd "$(dirname "$0")"; W=$1 H=$2 N=$3 B=$4 OUT=$5; rm -rf frames; mkdir frames; pids=()
for k in 0 1 2 3; do node film.cjs $W $H frames $(seq -s, $((N*k/4)) $((N*(k+1)/4-1))) > frames/$k.log & pids+=($!); done
for p in "${pids[@]}"; do wait $p; done
test "$(ls frames/*.jpg | wc -l)" = "$N"
D=$(echo "$N/30" | bc -l); python3 sound.py $D $B frames/sound.wav
ffmpeg -loglevel error -y -framerate 30 -i frames/%04d.jpg -i frames/sound.wav -t $D -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$OUT"
