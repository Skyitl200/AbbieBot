"""Place pointers on full, native photos. Inspection/preview thumbnails are separate."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,hashlib,math
ROOT=Path(__file__).resolve().parents[1]
manifest=ROOT/'study-data/lab-models/head-neck-muscles.json'
data=json.loads(manifest.read_text());assets=ROOT/'study-assets/lab-models'
# Reference coordinates use separate inspection copies, never resized quiz assets.
placements={
 'Frontalis':('JFK4.jpg',(340,148),(440,100)),
 'Occipitalis':('JFK.jpg',(437,382),(535,250)),
 'Orbicularis oculi':('JFK4.jpg',(285,314),(170,290)),
 'Orbicularis oris':('JFK4.jpg',(359,415),(410,468)),
 'Zygomaticus major':('JFK4.jpg',(323,368),(433,325)),
 'Zygomaticus minor':('JFK4.jpg',(304,367),(199,342)),
 'Mentalis':('JFK4.jpg',(383,513),(448,556)),
 'Platysma':('JFK4.jpg',(302,583),(193,563)),
 'Depressor labii inferioris':('JFK4.jpg',(363,497),(275,543)),
 'Depressor anguli oris':('JFK4.jpg',(321,495),(240,468)),
 'Masseter':('JFK2.jpg',(440,590),(340,697)),
 'Temporalis':('JFK2.jpg',(243,352),(106,331)),
 'Sternocleidomastoid':('JFK4.jpg',(450,635),(554,620)),
}
previews=[]
for model in data['models']:
 if model['name'] not in placements:
  model['verificationStatus']='pending'
  model['pendingReason'] = ('The prior marker was identified by the user as zygomaticus major. A separate confirmed levator labii superioris target is required.' if model['name']=='Levator labii superioris' else 'Deep to masseter; no confidently exposed buccinator target could be verified in these photos.')
  continue
 sourceName,target,tail=placements[model['name']]
 source=assets/'head-neck-muscles/originals'/sourceName
 original=Image.open(source).convert('RGB')
 inspect=original.copy();inspect.thumbnail((900,1000))
 sx=original.width/inspect.width;sy=original.height/inspect.height
 target=[round(target[0]*sx),round(target[1]*sy)];tail=[round(tail[0]*sx),round(tail[1]*sy)]
 model.update(verificationStatus='ready',sourceImageFile='head-neck-muscles/originals/'+sourceName,
  sourceImageSha256=hashlib.sha256(source.read_bytes()).hexdigest(),sourceImageSize=list(original.size),
  renderMethod='original-photo-pointer-overlay',view={'crop':[0,0,*original.size],'scale':1},annotation={'kind':'arrow','target':target,'tail':tail})
 image=original.copy();draw=ImageDraw.Draw(image);x,y=target;tx,ty=tail;dx=x-tx;dy=y-ty;length=math.hypot(dx,dy);ux=dx/length;uy=dy/length
 tip=(x-ux*8,y-uy*8);base=(tip[0]-ux*27,tip[1]-uy*27)
 draw.line([tail,base],fill='#051b26',width=12);draw.line([tail,base],fill='#00ffff',width=7)
 draw.polygon([tip,(base[0]-uy*12,base[1]+ux*12),(base[0]+uy*12,base[1]-ux*12)],fill='#00ffff',outline='#051b26',width=2)
 draw.ellipse((x-7,y-7,x+7,y+7),outline='#051b26',width=4);draw.ellipse((x-4,y-4,x+4,y+4),outline='#00ffff',width=3)
 path=assets/model['expectedImageFile'];image.save(path,quality=95,subsampling=0,optimize=True)
 model['annotation']['color'] = '#00ffff'
 model['annotation']['outline'] = '#051b26'
 if model['name']=='Zygomaticus major':model['reference']='User correction screenshot: maps zygomaticus major to the exact former hn-05 target, native coordinates [908, 1036].'
 model['imageSha256']=hashlib.sha256(path.read_bytes()).hexdigest()
 tile=Image.new('RGB',(360,520),'#fafafa');thumb=image.copy();thumb.thumbnail((350,475));tile.paste(thumb,((360-thumb.width)//2,35))
 ImageDraw.Draw(tile).text((8,8),model['name'],font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16),fill='black');previews.append(tile)
sheet=Image.new('RGB',(1440,math.ceil(len(previews)/4)*520),'#dddddd')
for i,tile in enumerate(previews):sheet.paste(tile,((i%4)*360,(i//4)*520))
sheet.save(assets/'head-neck-muscles-preview.jpg',quality=93)
data['status']='13 full-photo muscle cards; levator labii superioris awaits a separate confirmed target, and buccinator awaits an exposed view.'
data['sources']={p.name:{'file':'head-neck-muscles/originals/'+p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in (assets/'head-neck-muscles/originals').glob('*.jpg')}
manifest.write_text(json.dumps(data,indent=2)+'\n')
print(len(previews),'ready,',len(data['models'])-len(previews),'pending')
