#!/bin/bash
# render.sh WIDTH HEIGHT FRAMES OUT.mp4 : four browsers share the frames, then ffmpeg joins them with the sound.
set -e; cd "$(dirname "$0")"; W=$1 H=$2 N=$3 OUT=$4; rm -rf frames; mkdir frames; pids=()
for k in 0 1 2 3; do node film.cjs $W $H frames $(seq -s, $((N*k/4)) $((N*(k+1)/4-1))) > frames/$k.log & pids+=($!); done
for p in "${pids[@]}"; do wait $p; done
test "$(ls frames/*.jpg | wc -l)" = "$N"
A=site/assets/audio; D=$(echo "$N/30" | bc -l)
ffmpeg -loglevel error -y -framerate 30 -i frames/%04d.jpg -i $A/wind.wav -i $A/birds.wav -i $A/awaken.wav -filter_complex "[1]volume=0.35,afade=t=out:st=1.5:d=2.5[a];[2]adelay=1800:all=1,volume=0.8,afade=t=in:st=1.8:d=2[b];[3]adelay=1200:all=1,volume=1.1[c];[a][b][c]amix=3:normalize=0:duration=longest,alimiter=limit=0.9,afade=t=out:st=$(echo "$D-0.5"|bc -l):d=0.5[s]" -map 0:v -map "[s]" -t $D -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$OUT"
