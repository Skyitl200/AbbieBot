"""Render full-frame pig vessel identification cards from the supplied model."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, hashlib, math
ROOT=Path(__file__).resolve().parents[1]
folder=ROOT/'study-assets/lab-models/pig-anatomy'
source=folder/'original.jpg'
im=Image.open(source).convert('RGB')
rows=[
('Common carotid artery',[375,145],[235,75],['common carotid','carotid artery'],'Carries blood toward the head and neck.'),
('Axillary vein',[343,255],[190,160],['axillary v.'],'Drains the forelimb toward the cranial venous circulation.'),
('Axillary artery',[311,283],[170,265],['axillary a.'],'Supplies the forelimb.'),
('Internal jugular vein',[463,151],[600,100],['internal jugular','internal jugular v.'],'Drains deep structures of the head and neck.'),
('External jugular vein',[461,199],[620,170],['external jugular','external jugular v.'],'Drains superficial structures of the head and neck.'),
('Cranial vena cava',[406,310],[620,270],['cranial caval vein','superior vena cava','anterior vena cava'],'Returns blood from the cranial body to the right atrium. The guide calls this the superior vena cava; cranial vena cava is the veterinary term.'),
('Umbilical vein (cut)',[392,596],[180,595],['umbilical vein','cut umbilical vein'],'The cut umbilical vein carries placental blood toward the fetal liver.'),
('Renal vein',[462,697],[625,625],['renal v.'],'Drains the kidney into the caudal vena cava.'),
('Caudal vena cava',[420,725],[240,725],['caudal caval vein','inferior vena cava','posterior vena cava','inferior posterior vena cava'],'Returns blood from the caudal body toward the right atrium. The guide labels this the inferior (posterior) vena cava; caudal vena cava is the veterinary term.'),
('Renal artery',[465,725],[650,765],['renal a.'],'Supplies the kidney from the abdominal aorta.'),
('Abdominal aorta',[451,787],[650,815],['abdominal a.'],'Supplies abdominal organs and the caudal body through its branches.'),
('Umbilical artery',[481,913],[250,930],['umbilical arteries','umbilical a.'],'One of the paired arteries beside the urinary bladder that carry blood toward the placenta.')]

models=[]
for n,(name,target,tail,aliases,explanation) in enumerate(rows,1):
 card=im.copy();d=ImageDraw.Draw(card);x,y=target;tx,ty=tail;l=math.hypot(x-tx,y-ty);ux=(x-tx)/l;uy=(y-ty)/l;b=(x-ux*9,y-uy*9)
 d.line([tail,b],fill='#051b26',width=5);d.line([tail,b],fill='#00ffff',width=2);d.polygon([target,(b[0]-uy*4,b[1]+ux*4),(b[0]+uy*4,b[1]-ux*4)],fill='#00ffff',outline='#051b26',width=1)
 file=f'pig-anatomy/pig-{n:02}.jpg';card.save(ROOT/'study-assets/lab-models'/file,quality=95,subsampling=0,optimize=True)
 models.append({'id':f'pig-anatomy-{n:02}','name':name,'expectedImageFile':file,'verificationStatus':'ready','renderMethod':'original-photo-pointer-overlay','imageSha256':hashlib.sha256((ROOT/'study-assets/lab-models'/file).read_bytes()).hexdigest(),'annotation':{'kind':'arrow','target':target,'tail':tail,'color':'#00ffff','outline':'#051b26'},'view':{'crop':[0,0,*im.size],'scale':1},'questions':[{'id':f'lab-pig-anatomy-{n:02}','question':'Which structure is indicated by the cyan pointer?','type':'multiple_choice','difficulty':'easy','options':[name,*[r[0] for r in rows if r[0]!=name][:3]],'correct':[0],'typedAnswers':[name.lower(),*aliases],'explanation':explanation,'requiresModelImage':True}]})
data={'course':'Anatomy and Physiology Lab','category':'Blood Vessels','modelGroup':'Pig Dissection of Veins and Arteries','source':'Original user pig dissection photograph; twelve vessel targets mapped from the supplied labeled reference and reviewed against fetal pig dissection Figures 16.6–16.9. Cranial/superior and caudal/inferior/posterior vena cava terminology accepted. Guide-only obscured structures are not assigned speculative pointers. Full native framing retained.','sourceImageFile':'pig-anatomy/original.jpg','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(im.size),'models':models}
(ROOT/'study-data/lab-models/pig-anatomy.json').write_text(json.dumps(data,indent=2)+'\n')
