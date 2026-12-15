"""Render full-frame cardiac conduction identification cards from the supplied model."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, hashlib, math
ROOT=Path(__file__).resolve().parents[1]
folder=ROOT/'study-assets/lab-models/cardiac-conduction'
source=folder/'original.jpg'
im=Image.open(source).convert('RGB')
rows=[
('SA node',[337,306],[480,250],['sinoatrial node','sinoatrial','sinus node'],'The sinoatrial node initiates normal cardiac impulses near the superior vena cava–right atrium junction. This pointer indicates its anatomical region; the node is not separately colored on this model.'),
('AV node',[307,505],[160,450],['atrioventricular node','atrioventricular'],'The atrioventricular node delays conduction before impulses enter the AV bundle. It lies in the inferior interatrial septal region near the tricuspid valve. The node is not separately colored on this model.'),
('AV bundle',[310,568],[470,540],['atrioventricular bundle','bundle of His','his bundle','bundle his'],'The AV bundle (bundle of His) conducts impulses from the AV node into the bundle branches near the upper interventricular septum.'),
('Right bundle branch',[300,678],[160,620],['right atrioventricular bundle branch','right bundle'],'The right bundle branch travels along the right-ventricular side of the interventricular septum and conducts toward the right ventricular Purkinje network.'),
('Left bundle branch',[337,696],[490,650],['left atrioventricular bundle branch','left bundle'],'The left bundle branch travels along the left-ventricular side of the interventricular septum and conducts toward the left ventricular Purkinje network.'),
('Purkinje fibers',[471,842],[625,790],['purkinje fibres','purkinje conduction fibers','purkinje conduction fibres','conduction fibers'],'Purkinje fibers distribute impulses rapidly through the ventricular myocardium, coordinating ventricular contraction.'),
('Interventricular septum',[321,786],[460,820],['ventricular septum'],'The interventricular septum is the muscular partition separating the right and left ventricles; bundle branches run along its ventricular surfaces.')]

models=[]
for n,(name,target,tail,aliases,explanation) in enumerate(rows,1):
 card=im.copy();d=ImageDraw.Draw(card);x,y=target;tx,ty=tail;l=math.hypot(x-tx,y-ty);ux=(x-tx)/l;uy=(y-ty)/l;b=(x-ux*9,y-uy*9)
 d.line([tail,b],fill='#051b26',width=5);d.line([tail,b],fill='#00ffff',width=2);d.polygon([target,(b[0]-uy*4,b[1]+ux*4),(b[0]+uy*4,b[1]-ux*4)],fill='#00ffff',outline='#051b26',width=1)
 file=f'cardiac-conduction/cardiac-{n:02}.jpg';card.save(ROOT/'study-assets/lab-models'/file,quality=95,subsampling=0,optimize=True)
 models.append({'id':f'cardiac-conduction-{n:02}','name':name,'expectedImageFile':file,'verificationStatus':'ready','renderMethod':'original-photo-pointer-overlay','imageSha256':hashlib.sha256((ROOT/'study-assets/lab-models'/file).read_bytes()).hexdigest(),'annotation':{'kind':'arrow','target':target,'tail':tail,'color':'#00ffff','outline':'#051b26'},'view':{'crop':[0,0,*im.size],'scale':1},'questions':[{'id':f'lab-cardiac-conduction-{n:02}','question':('Which conduction node is normally located in the region indicated by the cyan pointer?' if n in [1,2] else 'Which structure is indicated by the cyan pointer?'),'type':'multiple_choice','difficulty':'easy','options':[name,*[r[0] for r in rows if r[0]!=name][:3]],'correct':[0],'typedAnswers':[name.lower(),*aliases],'explanation':explanation,'requiresModelImage':True}]})
data={'course':'Anatomy and Physiology Lab','category':'Heart','modelGroup':'Cardiac Conduction 3D Model','source':'Original user heart model photograph and supplied Figure 6.4 cardiac conduction reference. Full native framing retained. SA and AV node cards ask about anatomical regions because these nodes are not separately colored in the model.','sourceImageFile':'cardiac-conduction/original.jpg','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(im.size),'models':models}
(ROOT/'study-data/lab-models/cardiac-conduction.json').write_text(json.dumps(data,indent=2)+'\n')
