#!/usr/bin/env bash
# Renders the short sample reels in server/media (needs ffmpeg). They stand in
# for real films: replace them with your own .mp4 files to stream those instead.
set -euo pipefail
cd "$(dirname "$0")/../server/media"
i=0
while read -r name a b c hz; do
  i=$((i + 1))
  ffmpeg -loglevel error -y \
    -f lavfi -i "gradients=s=960x540:r=24:d=45:n=3:c0=0x$a:c1=0x$b:c2=0x$c:speed=0.012:seed=$i:type=radial" \
    -f lavfi -i "aevalsrc='0.09*(sin(2*PI*$hz*t)+0.6*sin(2*PI*$hz*1.5*t)+0.4*sin(2*PI*$hz*2.01*t))*(0.6+0.4*sin(2*PI*0.1*t))':d=45:s=44100" \
    -vf "noise=alls=6:allf=t,vignette=PI/4,fade=in:d=1.5,fade=out:st=43:d=2" -af "afade=in:d=2,afade=out:st=42:d=3" \
    -c:v libx264 -preset slow -crf 32 -pix_fmt yuv420p -c:a aac -b:a 64k -movflags +faststart "$name.mp4" </dev/null
done <<'REELS'
city 1b2a41 e4572e ffc857 110
waves 012a4a 61a5c2 f7ecd0 98
orbit 10002b 7b2cbf ff9e00 82
window 0f2027 3fb8af af1b3f 123
ridge 22223b e76f51 e9c46a 104
road 14080e e94f37 f77f00 92
forest 132a13 4f772d ecb365 116
field 1b512d f4d35e 0077b6 131
desert 641220 e85d04 faa307 87
REELS
