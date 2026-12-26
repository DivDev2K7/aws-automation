# Builds the particle portrait masks for the two portraits that follow Andy Jassy in the intro.
# Same recipe as prepare-portrait.py: hand-traced outline, monochrome, contrast, fade below the chin.
# Sources (kept out of Git in screenshots/, see public/notices/portraits.txt for licences):
#  vogels-source.jpg  WernerVogels.JPG from Wikimedia Commons (CC0), scaled to 800 px wide.
#  garman-source.jpg  World Economic Forum / Ciaran McCrickard, Flickr 54278842326 (CC BY-NC-SA 2.0),
#                     cropped to (300,20)-(760,480) of the 1024 px file and scaled 2x.
from PIL import Image, ImageDraw, ImageFilter, ImageOps
import base64
from pathlib import Path
W,H=220,328
people={
 'vogels':dict(src='screenshots/vogels-source.jpg',box=(165,120,675,880),credit='Adapted from WernerVogels.JPG, Raysonho @ Open Grid Scheduler / Grid Engine, CC0.',
  outline=[(400,150),(345,158),(300,180),(250,230),(222,300),(210,370),(205,402),(192,412),(190,450),(197,490),(212,522),(218,570),(226,625),(240,672),(256,700),(300,762),(350,792),(430,802),(500,782),(540,746),(585,690),(600,630),(610,580),(622,522),(637,495),(648,455),(646,415),(630,402),(618,402),(610,370),(590,300),(555,230),(500,180),(455,158)]),
 'garman':dict(src='screenshots/garman-source.jpg',box=(160,30,700,835),credit='Adapted from a World Economic Forum photograph by Ciaran McCrickard, CC BY-NC-SA 2.0.',
  outline=[(215,195),(230,150),(265,120),(320,95),(380,80),(440,75),(500,95),(550,125),(590,165),(620,210),(640,265),(646,320),(640,380),(625,430),(606,462),(592,472),(606,492),(650,545),(700,575),(700,835),(455,835),(430,790),(330,752),(255,742),(270,682),(258,626),(290,580),(312,562),(288,532),(264,482),(251,432),(244,382),(234,342),(228,300),(238,242)]),
}
for key,p in people.items():
 src=Image.open(p['src']).convert('RGB')
 mask=Image.new('L',src.size,0)
 ImageDraw.Draw(mask).polygon(p['outline'],fill=255)
 mask=mask.filter(ImageFilter.GaussianBlur(3)).crop(p['box'])
 im=ImageOps.grayscale(src.crop(p['box'])).filter(ImageFilter.UnsharpMask(radius=3,percent=155,threshold=2))
 # Stretch contrast over the traced figure only, so a bright or coloured backdrop does not skew it.
 im=ImageOps.autocontrast(im,cutoff=1,mask=mask.point(lambda v:255 if v>127 else 0))
 im=im.resize((W,H),Image.Resampling.LANCZOS);mask=mask.resize((W,H),Image.Resampling.LANCZOS)
 out=bytearray()
 for y in range(H):
  for x in range(W):
   m=mask.getpixel((x,y))/255
   # Fade below the chin, and towards the side edges where a shoulder runs out of the crop.
   fade=max(0,min(1,(H-y)/48))*max(0,min(1,x/22,(W-1-x)/22))
   v=im.getpixel((x,y))/255
   out.append(round(255*m*fade*max(0,min(1,(v-.11)/.85))**1.15))
 Image.frombytes('L',(W,H),bytes(out)).save('screenshots/'+key+'-particle-mask.png')
 Path('src/rd/portrait-data-'+key+'.js').write_text('/* '+p['credit']+' See /notices/portraits.txt. */\nexport const portraitWidth='+str(W)+'; export const portraitHeight='+str(H)+';\nexport const portraitBase64="'+base64.b64encode(out).decode()+'";\n',encoding='utf-8')
