"""Render full-frame vessel-wall identification cards from the supplied model."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, hashlib, math
ROOT=Path(__file__).resolve().parents[1]
folder=ROOT/'study-assets/lab-models/vein-artery-structure'
source=folder/'original.jpg'
im=Image.open(source).convert('RGB')
rows=[
('Tunica intima',[650,475],[430,420],['tunica interna'],'The innermost vessel-wall layer lines the lumen.'),
('Tunica media',[599,520],[390,570],[],'The middle vessel-wall layer contains smooth muscle and elastic tissue.'),
('Valve',[736,646],[470,720],['venous valve'],'Venous valves are folds of the tunica intima that help prevent backflow.'),
('Tunica externa',[594,748],[360,800],['tunica adventitia','adventitia'],'The outer connective-tissue layer supports and anchors the vessel.'),
('Internal elastic membrane',[1211,597],[1400,490],['internal elastic lamina'],'The internal elastic membrane lies between the tunica intima and tunica media.'),
('Basement membrane',[1655,638],[2020,590],['basal lamina'],'The basement membrane supports the endothelial lining; the gray band is indicated as in the supplied reference.'),
('Smooth muscle',[1205,743],[1400,800],['smooth muscle layer'],'Circumferential smooth muscle in the tunica media changes vessel diameter.'),
('External elastic membrane',[1220,908],[1400,990],['external elastic lamina'],'The external elastic membrane separates the tunica media from the tunica externa.')]
models=[]
for n,(name,target,tail,aliases,explanation) in enumerate(rows,1):
 card=im.copy();d=ImageDraw.Draw(card);x,y=target;tx,ty=tail;l=math.hypot(x-tx,y-ty);ux=(x-tx)/l;uy=(y-ty)/l;b=(x-ux*25,y-uy*25)
 d.line([tail,b],fill='#051b26',width=13);d.line([tail,b],fill='#00ffff',width=7);d.polygon([target,(b[0]-uy*11,b[1]+ux*11),(b[0]+uy*11,b[1]-ux*11)],fill='#00ffff',outline='#051b26',width=3)
 file=f'vein-artery-structure/va-{n:02}.jpg';card.save(ROOT/'study-assets/lab-models'/file,quality=95,subsampling=0,optimize=True)
 models.append({'id':f'vein-artery-structure-{n:02}','name':name,'expectedImageFile':file,'verificationStatus':'ready','renderMethod':'original-photo-pointer-overlay','imageSha256':hashlib.sha256((ROOT/'study-assets/lab-models'/file).read_bytes()).hexdigest(),'annotation':{'kind':'arrow','target':target,'tail':tail,'color':'#00ffff','outline':'#051b26'},'view':{'crop':[0,0,*im.size],'scale':1},'questions':[{'id':f'lab-vein-artery-structure-{n:02}','question':'Which structure is indicated by the cyan pointer?','type':'multiple_choice','difficulty':'easy','options':[name,*[r[0] for r in rows if r[0]!=name][:3]],'correct':[0],'typedAnswers':[name.lower(),*aliases],'explanation':explanation,'requiresModelImage':True}]})
data={'course':'Anatomy and Physiology Lab','category':'Blood Vessels','modelGroup':'Veins and Artery 3D Model','source':'Original user model photograph; eight structures and matching layer locations from the supplied workbook reference. Full native framing retained.','sourceImageFile':'vein-artery-structure/original.jpg','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(im.size),'models':models}
(ROOT/'study-data/lab-models/vein-artery-structure.json').write_text(json.dumps(data,indent=2)+'\n')
