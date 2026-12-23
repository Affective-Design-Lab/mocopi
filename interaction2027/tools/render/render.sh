#!/usr/bin/env bash
# BVH1本から、黒マネキンの動画（5秒）・静止画・コマ送り2枚を作る。BVHは手元で処理し、出力には含めない。
# 使い方: bash render.sh 歩行.bvh 開始秒 出力名 [出力先]     必要なもの: Node.js 18以降, gcc, ffmpeg
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); bvh=$1; s=$2; id=$3; out=${4:-.}; mkdir -p "$out"
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
gcc -O3 -march=native -ffast-math -o "$t/rend" "$here/rend.c" -lm
node "$here/prep.mjs" "$here/motion.mjs" "$here/../../vendor/mocopi-avatar/mocopi-avatar.glb" "$bvh" "$s" 5 60 "$t/m.bin" >/dev/null
"$t/rend" "$t/m.bin" 720 960 3 dark 1 | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 720x960 -r 60 -i - -an -map_metadata -1 \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:v libx264 -crf 21 -preset medium -movflags +faststart "$out/$id.mp4"
k=0
for f in $(node "$here/phase.mjs" "$bvh" "$s" 5 60 2); do
  k=$((k+1))
  "$t/rend" "$t/m.bin" 900 1200 3 print 0 "$f" | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 900x1200 -i - "$out/$id-print$k.png"
  if [ $k = 1 ]; then "$t/rend" "$t/m.bin" 720 960 3 dark 0 "$f" | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 720x960 -i - -q:v 3 "$out/$id.jpg"; fi
done
echo "$id"
