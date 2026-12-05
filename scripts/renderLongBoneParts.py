"""Render full-frame long-bone identification cards from the supplied model photo."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, hashlib, math
ROOT=Path(__file__).resolve().parents[1]; assets=ROOT/'study-assets/lab-models'; folder=assets/'long-bone-parts'; source=folder/'original.png'
original=Image.open(source).convert('RGB'); scale=original.width/900
rows=[
 ('Epiphyseal line',(606,53),(725,22),['epiphyseal line','epiphyseal scar'],'The epiphyseal line is the remnant of the growth plate after longitudinal growth ends.'),
 ('Spongy bone',(574,80),(762,118),['spongy bone','cancellous bone','trabecular bone'],'Spongy bone consists of a network of trabeculae with marrow spaces between them.'),
 ('Articular cartilage',(671,54),(777,52),['articular cartilage','hyaline articular cartilage'],'Articular cartilage covers the joint surface of an epiphysis and reduces friction.'),
 ('Red bone marrow',(531,107),(399,74),['red bone marrow','red marrow'],'Red bone marrow occupies spaces within spongy bone and produces blood cells.'),
 ('Periosteum',(393,396),(275,347),['periosteum'],'The periosteum is the connective tissue covering the outer bone surface except at articular cartilage. The pointer marks the peeled-back covering.'),
 ('Compact bone',(457,433),(561,416),['compact bone','cortical bone'],'Compact bone forms the dense outer wall of the bone; the pointer marks the exposed shaft wall.'),
 ('Yellow bone marrow',(422,502),(561,509),['yellow bone marrow','yellow marrow'],'Yellow bone marrow is rich in fat and occupies the medullary cavity in the adult shaft.'),
 ('Endosteum',(400,479),(283,459),['endosteum'],'The endosteum is the thin membrane lining the medullary cavity and internal bone surfaces.'),
 ('Distal epiphysis',[(484,638),(508,646),(477,758),(453,750)],None,['distal epiphysis'],'The distal epiphysis is the expanded end farthest from the trunk.'),
 ('Diaphysis',[(597,185),(622,193),(505,621),(480,613)],None,['diaphysis','shaft','shaft of long bone','bone shaft'],'The diaphysis is the shaft between the expanded ends.'),
 ('Proximal epiphysis',[(688,74),(712,82),(622,174),(598,166)],None,['proximal epiphysis'],'The proximal epiphysis is the expanded end nearest the trunk.'),
]
data={'course':'Anatomy and Physiology Lab','category':'Bones','modelGroup':'3D Parts of the Long Bone','source':'Original user-supplied long bone model photo. Location guide follows the second screenshot; arrows mark structures and brackets mark bone regions. Full native framing retained.','sourceImageFile':'long-bone-parts/original.png','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(original.size),'models':[]}
review=[];font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
pt=lambda p:tuple(round(v*scale) for v in p)
for i,(name,target,tail,aliases,explanation) in enumerate(rows,1):
 im=original.copy();d=ImageDraw.Draw(im)
 if tail is None:
  points=[pt(p) for p in target];d.line(points,fill='#051b26',width=11,joint='curve');d.line(points,fill='#00ffff',width=6,joint='curve');annotation={'kind':'bracket','points':points,'color':'#00ffff','outline':'#051b26'}
 else:
  x,y=pt(target);tx,ty=pt(tail);length=math.hypot(x-tx,y-ty);ux=(x-tx)/length;uy=(y-ty)/length;base=(x-ux*20,y-uy*20)
  d.line([(tx,ty),base],fill='#051b26',width=8);d.line([(tx,ty),base],fill='#00ffff',width=4)
  d.polygon([(x,y),(base[0]-uy*9,base[1]+ux*9),(base[0]+uy*9,base[1]-ux*9)],fill='#00ffff',outline='#051b26',width=2)
  annotation={'kind':'arrow','target':[x,y],'tail':[tx,ty],'color':'#00ffff','outline':'#051b26'}
 file=f'long-bone-parts/lb-{i:02}.jpg';im.save(assets/file,quality=96,subsampling=0,optimize=True)
 options=[name,*[r[0] for r in rows if r[0]!=name and (r[2] is None)==(tail is None)]]
 for row in rows:
  if len(options)>=4:break
  if row[0] not in options:options.append(row[0])
 data['models'].append({'id':f'long-bone-parts-{i:02}','name':name,'expectedImageFile':file,'verificationStatus':'ready','renderMethod':'original-photo-pointer-overlay','imageSha256':hashlib.sha256((assets/file).read_bytes()).hexdigest(),'annotation':annotation,'view':{'crop':[0,0,*original.size],'scale':1},'questions':[{'id':f'lab-long-bone-parts-{i:02}','question':'Which region is indicated by the cyan bracket?' if tail is None else 'Which structure is indicated by the cyan pointer?','type':'multiple_choice','difficulty':'easy','options':options[:4],'correct':[0],'typedAnswers':aliases,'explanation':explanation,'requiresModelImage':True}]})
 tile=Image.new('RGB',(400,430),'white');thumb=im.copy();thumb.thumbnail((396,396));tile.paste(thumb,(2,32));ImageDraw.Draw(tile).text((8,7),name,font=font,fill='black');review.append(tile)
sheet=Image.new('RGB',(1600,1290),'#eee')
for i,tile in enumerate(review):sheet.paste(tile,((i%4)*400,(i//4)*430))
sheet.save('/workspace/work/long-bone-preview.jpg',quality=94)
(ROOT/'study-data/lab-models/long-bone-parts.json').write_text(json.dumps(data,indent=2)+'\n')
