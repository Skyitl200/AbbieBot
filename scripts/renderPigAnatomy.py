"""Render full-frame fetal-pig vessel cards from reviewed native-image coordinates."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, hashlib, math
ROOT=Path(__file__).resolve().parents[1];folder=ROOT/'study-assets/lab-models/pig-anatomy';source=folder/'original.jpg';im=Image.open(source).convert('RGB')
rows=json.loads((ROOT/'study-data/lab-models/pig-anatomy-source.json').read_text())['items'];models=[]
for old in folder.glob('pig-*.jpg'):old.unlink()
for n,row in enumerate(rows,1):
 name=row['name'];target=row['target'];file='pig-anatomy/original.jpg';annotation=None
 if target:
  card=im.copy();d=ImageDraw.Draw(card);x,y=target;tail=[max(25,min(im.width-25,x+(175 if x>430 else -175))),max(25,y-65)];tx,ty=tail;l=math.hypot(x-tx,y-ty);ux=(x-tx)/l;uy=(y-ty)/l;b=(x-ux*9,y-uy*9)
  d.line([tail,b],fill='#051b26',width=5);d.line([tail,b],fill='#00ffff',width=2);d.polygon([target,(b[0]-uy*4,b[1]+ux*4),(b[0]+uy*4,b[1]-ux*4)],fill='#00ffff',outline='#051b26',width=1)
  file=f'pig-anatomy/pig-{n:02}.jpg';card.save(ROOT/'study-assets/lab-models'/file,quality=95,subsampling=0,optimize=True);annotation={'kind':'arrow','target':target,'tail':tail,'color':'#00ffff','outline':'#051b26'}
 aliases=[name.lower(),*[a.lower() for a in row['aliases']]]
 explanation=f'{name}. Anatomical right and left refer to the pig: its right is on the left side of this photograph.'
 if name=='Cranial vena cava':explanation+=' Also called the superior or anterior vena cava.'
 if name=='Caudal vena cava':explanation+=' Also called the inferior or posterior vena cava.'
 if name=='Umbilical arteries':explanation+=' The pointer identifies one of the paired arteries flanking the urinary bladder.'
 if name=='Pulmonary trunk':explanation+=' This fetal vessel leaves the right ventricle; vessel type is defined by blood-flow direction, not the paint color.'
 questions=[]
 if target:
  # Include the opposite side or neighboring vessel among distractors where available.
  opposite=name.replace('Right ','Left ') if name.startswith('Right ') else name.replace('Left ','Right ')
  pool=[opposite]+[r['name'] for r in rows if r['target']]
  others=list(dict.fromkeys(v for v in pool if v!=name and any(r['name']==v for r in rows)))[:3]
  questions=[{'id':f"lab-{row['id']}",'question':'Which blood vessel is indicated by the cyan pointer? Include right or left when applicable.','type':'multiple_choice','difficulty':'easy','options':[name,*others],'correct':[0],'typedAnswers':aliases,'explanation':explanation,'requiresModelImage':True}]
 models.append({'id':row['id'],'name':name,'expectedImageFile':file,'verificationStatus':'ready' if target else 'reference-only','renderMethod':'original-photo-pointer-overlay' if target else 'unmodified-reference-photo','imageSha256':hashlib.sha256((ROOT/'study-assets/lab-models'/file).read_bytes()).hexdigest(),'annotation':annotation,'view':{'crop':[0,0,*im.size],'scale':1},'questions':questions})
data={'course':'Anatomy and Physiology Lab','category':'Blood Vessels','modelGroup':'Pig Dissection of Veins and Arteries','source':'Original unenhanced user-provided pig dissection photograph, with the blood vessels labeled in fetal pig dissection Figures 16.6–16.9. Original full framing preserved. Obscured structures are listed without speculative identification arrows.','sourceImageFile':'pig-anatomy/original.jpg','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(im.size),'models':models}
(ROOT/'study-data/lab-models/pig-anatomy.json').write_text(json.dumps(data,indent=2)+'\n')
print(len(models),'listed vessels;',sum(bool(m['questions']) for m in models),'identification cards')
