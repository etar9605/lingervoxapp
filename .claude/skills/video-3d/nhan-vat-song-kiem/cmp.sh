#!/bin/bash
# cmp.sh: the drawing, the model and both laid over one another at one scale
(cd view; node build.mjs); [ "$1" = pose ] || { python3 build.py ${Q:-fast} | grep -E "triangles|Error"; python3 vrm.py; }; timeout 70 node shoot.cjs ov '{v:"ref",pose:"draw",w:1080,h:1065,bg:0xffffff}'
python3 - <<'P'
from PIL import Image, ImageDraw
import numpy as np
a=Image.open('ref.png').convert('RGB'); b=Image.open('pic/ov0.jpg').convert('RGB'); A,B=[np.asarray(i.convert('L')) for i in (a,b)]; o=Image.new('RGB',(2520,950))
for k,i in enumerate((a,b,Image.fromarray(np.stack([A,B,B],-1)))): o.paste(i.crop((60,50,900,1000)),(840*k,0))
d=ImageDraw.Draw(o)
for y in range(50,950,50): d.line([(0,y),(2520,y)],fill=(255,170,170)); d.text((2,y-11),str(y+50),fill=(200,0,0))
o.save('cmp.png')
P
