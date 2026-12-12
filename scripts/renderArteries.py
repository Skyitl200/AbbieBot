"""Build artery identification and optional origin/supply cards from two full model photos."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,math,hashlib
ROOT=Path(__file__).resolve().parents[1];assets=ROOT/'study-assets/lab-models';folder=assets/'arteries';rows=json.loads((ROOT/'study-data/lab-models/arteries-source.json').read_text())['items'];models=[];review=[]
photos={k:Image.open(folder/f'original-{k}.jpg').convert('RGB') for k in ['upper','lower']}
# Origins accepted in the lab's terminology, with anatomical qualifications in explanations.
origin_aliases={
'Common carotid artery':['left from aortic arch and right from brachiocephalic trunk','aortic arch on left, brachiocephalic trunk on right'],
'Basilar artery':['vertebral arteries','vertebral artery','union of vertebral arteries'],
'Deep palmar arch':['radial artery','radial and ulnar arteries','radial artery and deep branch of ulnar artery'],
'Posterior tibial artery':['popliteal artery','tibioperoneal trunk'],
'Fibular artery':['posterior tibial artery','tibioperoneal trunk'],
'Plantar arch':['posterior tibial artery','lateral plantar artery','lateral plantar artery and deep plantar branch of dorsalis pedis'],
}
supply_aliases={'Common carotid artery':['head and neck'],'External carotid artery':['extracranial structures'],'Internal carotid artery':['brain','cerebrum'],'Vertebral artery':['posterior brain and spinal cord'],'Basilar artery':['brainstem'],'Ascending aorta':['heart'],'Aortic arch':['head neck and upper limbs'],'Brachiocephalic trunk':['right head neck and upper limb'],'Right subclavian artery':['right upper limb'],'Left subclavian artery':['left upper limb'],'Thoracic aorta':['thorax','chest wall and thoracic organs'],'Right coronary artery':['heart','myocardium'],'Left coronary artery':['heart','myocardium'],'Celiac trunk':['upper abdominal viscera'],'Common hepatic artery':['liver gallbladder and pancreas'],'Superior mesenteric artery':['midgut','small intestine and proximal colon'],'Abdominal aorta':['abdomen pelvis and lower limbs'],'Internal iliac artery':['pelvic wall and viscera','pelvis'],'External iliac artery':['lower limb'],'Femoral artery':['thigh','thigh muscles'],'Popliteal artery':['knee'],'Anterior tibial artery':['anterior lower leg muscles'],'Posterior tibial artery':['posterior lower leg muscles'],'Fibular artery':['lateral lower leg muscles'],'Arcuate artery':['foot'],'Plantar arch':['foot']}
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for r in rows:
 im=photos[r['photo']].copy();size=list(im.size);name=r['name'];file=f"arteries/original-{r['photo']}.jpg";annotation=None
 if r['target']:
  target=r['target'];inspection=im.copy();inspection.thumbnail((1100,1100));scale=im.width/inspection.width;x,y=[round(v*scale) for v in target]
  # Short arrows approach from adjacent space; target tips remain on the selected red vessel.
  dx=-85 if target[0]>inspection.width*.6 else 85;ty=max(20,min(inspection.height-20,target[1]-42));tx=max(20,min(inspection.width-20,target[0]+dx));tx,ty=[round(v*scale) for v in (tx,ty)];length=math.hypot(x-tx,y-ty);ux=(x-tx)/length;uy=(y-ty)/length;base=(x-ux*25,y-uy*25);draw=ImageDraw.Draw(im)
  draw.line([(tx,ty),base],fill='#051b26',width=13);draw.line([(tx,ty),base],fill='#00ffff',width=7);draw.polygon([(x,y),(base[0]-uy*11,base[1]+ux*11),(base[0]+uy*11,base[1]-ux*11)],fill='#00ffff',outline='#051b26',width=3)
  file=f"arteries/{r['id']}.jpg";im.save(assets/file,quality=95,subsampling=0,optimize=True);annotation={'kind':'arrow','target':[x,y],'tail':[tx,ty],'color':'#00ffff','outline':'#051b26'}
  tile=Image.new('RGB',(340,490),'white');thumb=im.copy();thumb.thumbnail((336,448));tile.paste(thumb,((340-thumb.width)//2,38));ImageDraw.Draw(tile).text((5,6),name,font=font,fill='black');review.append(tile)
 aliases=[name.lower(),*r['aliases']];
 if name.endswith(' artery'):aliases+=[name[:-7].lower(),name[:-7].lower()+' a.']
 explanation=f"{name}: origin — {r['origin']}. Supplies — {r['supply']}."
 if name=='Suprarenal artery':explanation+=' The table describes the middle suprarenal artery from the abdominal aorta; suprarenal arteries also arise from inferior phrenic and renal arteries.'
 if name=='Fibular artery':explanation+=' The table simplifies its origin as posterior tibial; the fibular artery commonly arises from the tibioperoneal trunk.'
 if name=='Deep palmar arch':explanation+=' The deep arch is formed mainly by the radial artery with an ulnar contribution.'
 questions=[]
 def question(kind,prompt,correct,accepted,pool):
  distractors=[v for v in dict.fromkeys(pool) if v!=correct and v.lower() not in [a.lower() for a in accepted]]
  questions.append({'id':f"lab-{r['id']}-{kind}",'question':prompt,'questionKind':kind,'type':'multiple_choice','difficulty':'easy','options':[correct,*distractors[:3]],'correct':[0],'typedAnswers':list(dict.fromkeys([correct.lower(),*accepted])),'explanation':explanation,'requiresModelImage':True})
 if annotation:question('identification','Which artery is indicated by the cyan pointer?',name,aliases,[a['name'] for a in rows if a['region']==r['region']]+[a['name'] for a in rows])
 oa=origin_aliases.get(name,[])
 if r['origin'].endswith(' artery'):oa += [r['origin'][:-7].lower(),r['origin'][:-7].lower()+' a.']
 if r['origin'].endswith((' artery', ' trunk', ' aorta', ' arch')):
  oa += ['from '+r['origin'].lower(), 'branch of '+r['origin'].lower()]
  if name in ['Aortic arch','Thoracic aorta','Abdominal aorta','Axillary artery','Brachial artery','Femoral artery','Popliteal artery','Dorsalis pedis artery']:
   oa += ['continuation of '+r['origin'].lower()]
 prompt=f"Where does the {name.lower()} originate?"
 if name in ['Suprarenal artery','Fibular artery']:prompt=f"According to the supplied lab table, where does the {name.lower()} originate?"
 question('origin',prompt,r['origin'],oa,[a['origin'] for a in rows])
 question('supply',f"What region or organs does the {name.lower()} supply?",r['supply'],supply_aliases.get(name,[]),[a['supply'] for a in rows])
 models.append({'id':r['id'],'name':name,'expectedImageFile':file,'verificationStatus':'ready' if annotation else 'reference-only','renderMethod':'original-photo-pointer-overlay' if annotation else 'unmodified-reference-photo','imageSha256':hashlib.sha256((assets/file).read_bytes()).hexdigest(),'sourceImageFile':f"arteries/original-{r['photo']}.jpg",'sourceImageSize':size,'view':{'crop':[0,0,*size],'scale':1},'annotation':annotation,'questions':questions})
for page in range(math.ceil(len(review)/12)):
 sheet=Image.new('RGB',(1360,1470),'#eee')
 for i,tile in enumerate(review[page*12:(page+1)*12]):sheet.paste(tile,((i%4)*340,(i//4)*490))
 sheet.save(f'/workspace/work/arteries-input/review-{page+1}.jpg',quality=94)
data={'course':'Anatomy and Physiology Lab','category':'Blood Vessels','modelGroup':'Arteries','source':'Two original user-uploaded whole-body arterial model photos; requested vocabulary, origins and supply areas from the supplied lab pages. Identification markers are limited to visible, distinguishable vessels.','models':models}
(ROOT/'study-data/lab-models/arteries.json').write_text(json.dumps(data,indent=2)+'\n')
print(len(models),'arteries;',len(review),'identification cards;',sum(len(m['questions']) for m in models),'total optional questions')
