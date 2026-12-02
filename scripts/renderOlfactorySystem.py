"""Render cyan pointers on the complete original olfactory-system model photo."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,hashlib,math
ROOT=Path(__file__).resolve().parents[1];assets=ROOT/'study-assets/lab-models';source=assets/'olfactory-system/original.jpg'
original=Image.open(source).convert('RGB');inspection=original.copy();inspection.thumbnail((900,1000))
rows=[
 ('Olfactory tract',(295,98),(205,48),['olfactory tract'],'The olfactory tract carries information from the olfactory bulb toward olfactory brain regions.'),
 ('Olfactory bulb',(504,111),(578,60),['olfactory bulb'],'The olfactory bulb receives input from olfactory receptor neurons and contains the first major synapses in this pathway.'),
 ('Olfactory nerves',(482,216),(595,220),['olfactory nerves','olfactory nerve','olfactory nerve fibers','fila olfactoria','cranial nerve I','cranial nerve 1','CN I','CN 1'],'Olfactory nerve bundles carry receptor-neuron axons through the cribriform plate to the olfactory bulb.'),
 ('Olfactory hairs',(511,315),(605,362),['olfactory hairs','olfactory cilia','sensory olfactory cilia'],'Olfactory hairs are sensory cilia of olfactory receptor neurons that interact with odorants. This model target follows the supplied classroom labeling guide.'),
 ('Nostril',(713,599),(815,539),['nostril','external naris','anterior naris','naris','external nares','nares','nostrils'],'The nostril, or external naris, is an external opening through which air enters the nasal cavity.'),
]
data={'course':'Anatomy and Physiology Lab','category':'Special Senses','modelGroup':'3D Olfactory System Model','source':'Original OlfactorySenses.jpg from user upload; marker locations follow the supplied second screenshot. Quiz photos retain full native framing and orientation.','sourceImageFile':'olfactory-system/original.jpg','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(original.size),'referenceNotes':['The classroom guide calls the inferior marked filament region olfactory hairs. True olfactory hairs are microscopic sensory cilia, not ordinary nasal hairs. This schematic model placement follows the user-provided guide.'],'models':[]}
review=[];font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
for i,(name,target,tail,aliases,explanation) in enumerate(rows,1):
 sx=original.width/inspection.width;sy=original.height/inspection.height
 x,y=[round(target[0]*sx),round(target[1]*sy)];tx,ty=[round(tail[0]*sx),round(tail[1]*sy)]
 image=original.copy();draw=ImageDraw.Draw(image);dx=x-tx;dy=y-ty;length=math.hypot(dx,dy);ux=dx/length;uy=dy/length
 tip=(x-ux*5,y-uy*5);base=(tip[0]-ux*16,tip[1]-uy*16)
 draw.line([(tx,ty),base],fill='#051b26',width=7);draw.line([(tx,ty),base],fill='#00ffff',width=4)
 draw.polygon([tip,(base[0]-uy*8,base[1]+ux*8),(base[0]+uy*8,base[1]-ux*8)],fill='#00ffff',outline='#051b26',width=2)
 draw.ellipse((x-4,y-4,x+4,y+4),outline='#00ffff',width=2)
 file=f'olfactory-system/os-{i:02}.jpg';image.save(assets/file,quality=96,subsampling=0,optimize=True)
 data['models'].append({'id':f'olfactory-system-{i:02}','name':name,'expectedImageFile':file,'verificationStatus':'ready','renderMethod':'original-photo-pointer-overlay','imageSha256':hashlib.sha256((assets/file).read_bytes()).hexdigest(),'annotation':{'kind':'arrow','target':[x,y],'tail':[tx,ty],'color':'#00ffff','outline':'#051b26'},'view':{'crop':[0,0,*original.size],'scale':1},'questions':[{'id':f'lab-olfactory-system-{i:02}','question':'Which structure is indicated by the cyan pointer?','type':'multiple_choice','difficulty':'easy','options':[name,*[r[0] for r in rows if r[0]!=name][:3]],'correct':[0],'typedAnswers':aliases,'explanation':explanation,'requiresModelImage':True}]})
 tile=Image.new('RGB',(512,510),'white');thumb=image.copy();thumb.thumbnail((502,465));tile.paste(thumb,((512-thumb.width)//2,35));ImageDraw.Draw(tile).text((10,8),name,font=font,fill='black');review.append(tile)
sheet=Image.new('RGB',(1536,1020),'#dddddd')
for i,tile in enumerate(review):sheet.paste(tile,((i%3)*512,(i//3)*510))
sheet.save(assets/'olfactory-system-preview.jpg',quality=94)
(ROOT/'study-data/lab-models/olfactory-system.json').write_text(json.dumps(data,indent=2)+'\n')
print('Rendered five cards at',original.size)
