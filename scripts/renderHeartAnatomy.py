"""Render full-frame internal heart anatomy cards from reviewed native-image coordinates."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, hashlib, math
ROOT=Path(__file__).resolve().parents[1];folder=ROOT/'study-assets/lab-models/heart-anatomy';source=folder/'original.jpg';im=Image.open(source).convert('RGB')
rows=json.loads((ROOT/'study-data/lab-models/heart-anatomy-source.json').read_text())['items'];models=[]
for old in folder.glob('heart-*.jpg'):old.unlink()
for n,row in enumerate(rows,1):
 name=row['name'];target=row['target'];file='heart-anatomy/original.jpg';annotation=None
 if target:
  card=im.copy();d=ImageDraw.Draw(card)
  if row.get('circleBounds'):
   bounds=row['circleBounds'];d.ellipse(bounds,outline='#051b26',width=17);d.ellipse([bounds[0]+4,bounds[1]+4,bounds[2]-4,bounds[3]-4],outline='#00ffff',width=9)
   annotation={'kind':'ellipse','bounds':bounds,'color':'#00ffff','outline':'#051b26'}
  else:
   x,y=target;tail=[max(25,min(im.width-25,x+(420 if x>1080 else -420))),max(25,y-180)];tx,ty=tail;l=math.hypot(x-tx,y-ty);ux=(x-tx)/l;uy=(y-ty)/l;b=(x-ux*23,y-uy*23)
   d.line([tail,b],fill='#051b26',width=13);d.line([tail,b],fill='#00ffff',width=7);d.polygon([target,(b[0]-uy*10,b[1]+ux*10),(b[0]+uy*10,b[1]-ux*10)],fill='#00ffff',outline='#051b26',width=3)
   annotation={'kind':'arrow','target':target,'tail':tail,'color':'#00ffff','outline':'#051b26'}
  file=f"heart-anatomy/heart-{row['id'].rsplit('-',1)[1]}.jpg";card.save(ROOT/'study-assets/lab-models'/file,quality=95,subsampling=0,optimize=True)
 aliases=[name.lower(),*[a.lower() for a in row['aliases']]]
 explanation=row['explanation']
 questions=[]
 if target:
  # Include the opposite side or neighboring vessel among distractors where available.
  opposite=name.replace('Right ','Left ') if name.startswith('Right ') else name.replace('Left ','Right ')
  pool=[opposite]+[r['name'] for r in rows if r['target']]
  others=list(dict.fromkeys(v for v in pool if v!=name and any(r['name']==v for r in rows)))[:3]
  questions=[{'id':f"lab-{row['id']}",'question':('Which heart chamber is circled in cyan?' if row.get('circleBounds') else 'Which valve is being pointed at?' if 'valve' in name.lower() else 'Which heart structure is indicated by the cyan pointer?'),'type':'multiple_choice','difficulty':'easy','options':[name,*others],'correct':[0],'typedAnswers':aliases,'explanation':explanation,'requiresModelImage':True}]
 models.append({'id':row['id'],'name':name,'expectedImageFile':file,'verificationStatus':'ready' if target else 'reference-only','renderMethod':('original-photo-chamber-circle' if row.get('circleBounds') else 'original-photo-pointer-overlay') if target else 'unmodified-reference-photo','imageSha256':hashlib.sha256((ROOT/'study-assets/lab-models'/file).read_bytes()).hexdigest(),'annotation':annotation,'view':{'crop':[0,0,*im.size],'scale':1},'questions':questions})
data={'course':'Anatomy and Physiology Lab','category':'Heart','modelGroup':'3D Heart Anatomy','source':'Original user heart model photograph and supplied Figure 4.3 internal heart anatomy reference. Full native framing retained. Seven structures not clearly exposed are listed without identification questions.','sourceImageFile':'heart-anatomy/original.jpg','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(im.size),'models':models}
(ROOT/'study-data/lab-models/heart-anatomy.json').write_text(json.dumps(data,indent=2)+'\n')
print(len(models),'listed structures;',sum(bool(m['questions']) for m in models),'identification cards')
