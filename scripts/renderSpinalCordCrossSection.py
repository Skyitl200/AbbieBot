"""Add pointers to the full native spinal cord model photo; no crop, zoom or rotation."""
from pathlib import Path
import hashlib,json,math
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[1]
manifest=ROOT/'study-data/lab-models/spinal-cord-cross-section.json'
data=json.loads(manifest.read_text());source=ROOT/'study-assets/lab-models'/data['sourceImageFile']
assert hashlib.sha256(source.read_bytes()).hexdigest()==data['sourceImageSha256']
original=Image.open(source).convert('RGB');assert list(original.size)==data['sourceImageSize']
review=[]
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20)
for model in data['models']:
 image=original.copy();draw=ImageDraw.Draw(image);a=model['annotation'];x,y=a['target']
 if a['kind']=='region':
  r=a['radius'];draw.ellipse((x-r,y-r,x+r,y+r),outline='black',width=14);draw.ellipse((x-r+4,y-r+4,x+r-4,y+r-4),outline='#00edff',width=7)
 else:
  tx,ty=a['tail'];dx,dy=x-tx,y-ty;length=math.hypot(dx,dy);ux,uy=dx/length,dy/length
  tip=(x-ux*15,y-uy*15);base=(tip[0]-ux*38,tip[1]-uy*38)
  draw.line([(tx,ty),base],fill='black',width=14);draw.line([(tx,ty),base],fill='#00edff',width=7)
  draw.polygon([tip,(base[0]-uy*18,base[1]+ux*18),(base[0]+uy*18,base[1]-ux*18)],fill='#00edff',outline='black',width=3)
  draw.ellipse((x-15,y-15,x+15,y+15),outline='black',width=7);draw.ellipse((x-11,y-11,x+11,y+11),outline='#00edff',width=4)
 destination=ROOT/'study-assets/lab-models'/model['expectedImageFile'];image.save(destination,quality=95,subsampling=0,optimize=True)
 model['imageSha256']=hashlib.sha256(destination.read_bytes()).hexdigest()
 tile=Image.new('RGB',(600,520),'white');thumb=image.copy();thumb.thumbnail((590,470));tile.paste(thumb,((600-thumb.width)//2,45));ImageDraw.Draw(tile).text((10,10),model['name'],fill='black',font=font);review.append(tile)
sheet=Image.new('RGB',(1800,math.ceil(len(review)/3)*520),'#dddddd')
for i,tile in enumerate(review):sheet.paste(tile,((i%3)*600,(i//3)*520))
sheet.save(ROOT/'study-assets/lab-models/spinal-cord-cross-section-preview.jpg',quality=92)
manifest.write_text(json.dumps(data,indent=2)+'\n')
print('Rendered',len(review),'native-size cards:',original.size)
