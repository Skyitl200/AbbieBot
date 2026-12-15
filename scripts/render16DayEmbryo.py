"""Render full-frame 16-day embryo identification cards from the supplied model."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, hashlib, math
ROOT=Path(__file__).resolve().parents[1]
folder=ROOT/'study-assets/lab-models/16-day-embryo'
source=folder/'original.jpg'
im=Image.open(source).convert('RGB')
rows=[
('Intervillous space',[387,295],[540,225],['intervillous spaces'],'Maternal blood occupies the intervillous spaces surrounding chorionic villi.'),
('Chorionic villus',[249,374],[125,410],['chorionic villi'],'Chorionic villi project into the surrounding maternal blood spaces.'),
('Amniotic cavity',[369,438],[240,440],['amniotic space'],'The amniotic cavity lies above the embryonic disc, inside the amnion.'),
('Ectoderm',[367,453],[255,505],['embryonic ectoderm'],'The ectoderm is the embryonic layer facing the amniotic cavity.'),
('Endoderm',[369,470],[260,550],['embryonic endoderm'],'The endoderm is the embryonic layer facing the yolk sac.'),
('Yolk sac',[375,502],[500,555],['yolk sack','umbilical vesicle'],'The yolk sac is the yellow sac below the embryonic disc.'),
('Amnion',[382,415],[485,375],['amniotic membrane'],'The amnion is the membrane enclosing the amniotic cavity.'),
('Allantois',[455,448],[570,465],['allantoic diverticulum'],'The allantois is the small outpouching extending from the yolk-sac region into the connecting stalk.')]

models=[]
for n,(name,target,tail,aliases,explanation) in enumerate(rows,1):
 card=im.copy();d=ImageDraw.Draw(card);x,y=target;tx,ty=tail;l=math.hypot(x-tx,y-ty);ux=(x-tx)/l;uy=(y-ty)/l;b=(x-ux*9,y-uy*9)
 d.line([tail,b],fill='#051b26',width=5);d.line([tail,b],fill='#00ffff',width=2);d.polygon([target,(b[0]-uy*4,b[1]+ux*4),(b[0]+uy*4,b[1]-ux*4)],fill='#00ffff',outline='#051b26',width=1)
 file=f'16-day-embryo/embryo-{n:02}.jpg';card.save(ROOT/'study-assets/lab-models'/file,quality=95,subsampling=0,optimize=True)
 models.append({'id':f'16-day-embryo-{n:02}','name':name,'expectedImageFile':file,'verificationStatus':'ready','renderMethod':'original-photo-pointer-overlay','imageSha256':hashlib.sha256((ROOT/'study-assets/lab-models'/file).read_bytes()).hexdigest(),'annotation':{'kind':'arrow','target':target,'tail':tail,'color':'#00ffff','outline':'#051b26'},'view':{'crop':[0,0,*im.size],'scale':1},'questions':[{'id':f'lab-16-day-embryo-{n:02}','question':'Which structure is indicated by the cyan pointer?','type':'multiple_choice','difficulty':'easy','options':[name,*[r[0] for r in rows if r[0]!=name][:3]],'correct':[0],'typedAnswers':[name.lower(),*aliases],'explanation':explanation,'requiresModelImage':True}]})
data={'course':'Anatomy and Physiology Lab','category':'Reproductive System','modelGroup':'3D Model of 16 Day Embryo','source':'Original user embryo model photograph; eight structures and matching locations from the supplied 16-day embryo workbook reference. Full native framing retained.','sourceImageFile':'16-day-embryo/original.jpg','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(im.size),'models':models}
(ROOT/'study-data/lab-models/16-day-embryo.json').write_text(json.dumps(data,indent=2)+'\n')
