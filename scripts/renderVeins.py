"""Render full-frame vein cards with verified targets and optional drainage sections."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,hashlib,math
ROOT=Path(__file__).resolve().parents[1];assets=ROOT/'study-assets/lab-models';folder=assets/'veins';rows=json.loads((ROOT/'study-data/lab-models/veins-source.json').read_text())['items'];photos={k:Image.open(folder/f'original-{k}.jpg').convert('RGB') for k in ['upper','lower']};models=[];review=[]
empty_aliases={
'Facial vein':['internal jugular vein','common facial vein'],
'Superior sagittal sinus':['confluence of sinuses','confluence','internal jugular vein via transverse and sigmoid sinuses'],
'Internal jugular vein':['brachiocephalic vein','joins subclavian to form brachiocephalic vein'],
'Occipital vein':['external jugular vein'],
'Median cubital vein':['basilic vein','connection between basilic and cephalic veins'],
'Basilic vein':['axillary vein','joins brachial veins to form axillary vein'],
'Suprarenal veins':['right into inferior vena cava and left into left renal vein','right IVC left renal vein'],
'Gonadal veins':['right into inferior vena cava and left into left renal vein','right IVC left renal vein'],
'Ascending lumbar veins':['azygos and hemiazygos veins','right azygos left hemiazygos'],
'Superior mesenteric vein':['hepatic portal vein','portal vein'],
'Splenic vein':['hepatic portal vein','portal vein'],
'Hepatic portal vein':['liver sinusoids','hepatic sinusoids','sinusoids of liver'],
'Posterior tibial veins':['popliteal vein','tibioperoneal venous trunk'],
'Fibular veins':['popliteal vein','tibioperoneal venous trunk'],
}
drain_aliases={
'Superficial temporal vein':['chewing muscles and scalp','temporal scalp'],'Facial vein':['skin and muscles of face'],
'Superior sagittal sinus':['brain'],'Inferior sagittal sinus':['brain'],
'Occipital vein':['posterior scalp'],'External jugular vein':['facial muscles and scalp','scalp and face'],
'Vertebral vein':['spinal cord and neck muscles'],'Subclavian vein':['axillary vein','upper limb'],
'Brachiocephalic vein':['internal jugular and subclavian veins'],
'Superior vena cava':['brachiocephalic and azygos veins','upper body'],
'Brachial veins':['radial and ulnar veins','deep upper limb'],'Median cubital vein':['forearm','superficial forearm'],
'Basilic vein':['medial arm'],'Cephalic vein':['lateral arm'],
'Axillary vein':['brachial and cephalic veins','upper limb'],'Hepatic veins':['liver'],
'Suprarenal veins':['adrenal glands'],'Renal veins':['kidneys'],'Gonadal veins':['ovaries or testes','gonads'],
'Lumbar veins':['spinal cord and body wall'],'Inferior vena cava':['lower body'],
'Median sacral vein':['sacrum and coccyx'],'Ascending lumbar veins':['lumbar venous connections','posterior body wall'],
'Inferior mesenteric vein':['rectum and distal colon','distal colon and rectum'],
'Superior mesenteric vein':['midgut','small intestine and proximal colon'],
'Splenic vein':['spleen and pancreas'],'Gastric veins':['stomach'],
'Hepatic portal vein':['digestive organs','gastrointestinal tract spleen pancreas and gallbladder','superior mesenteric splenic cystic and gastric veins'],
'Small saphenous vein':['lateral lower leg','posterior lower leg'],
'Posterior tibial veins':['posterior lower leg'],'Fibular veins':['lateral lower leg'],'Anterior tibial veins':['anterior lower leg'],
'Popliteal vein':['lower leg','all lower leg veins'],'Great saphenous vein':['medial lower leg and thigh'],
'Femoral vein':['deep thigh muscles','thigh and lower limb'],'External iliac vein':['lower limb','all leg veins'],
'Internal iliac vein':['pelvic wall and viscera'],'Common iliac vein':['pelvic cavity and leg veins','pelvis and lower limb'],
}
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for r in rows:
 im=photos[r['photo']].copy();size=list(im.size);name=r['name'];file=f"veins/original-{r['photo']}.jpg";annotation=None
 if r['target']:
  x,y=r['target'];tx=max(35,min(im.width-35,x+(185 if x<im.width*.6 else -185)));ty=max(35,y-100);length=math.hypot(x-tx,y-ty);ux=(x-tx)/length;uy=(y-ty)/length;base=(x-ux*25,y-uy*25);draw=ImageDraw.Draw(im)
  draw.line([(tx,ty),base],fill='#051b26',width=13);draw.line([(tx,ty),base],fill='#00ffff',width=7);draw.polygon([(x,y),(base[0]-uy*11,base[1]+ux*11),(base[0]+uy*11,base[1]-ux*11)],fill='#00ffff',outline='#051b26',width=3)
  file=f"veins/{r['id']}.jpg";im.save(assets/file,quality=95,subsampling=0,optimize=True);annotation={'kind':'arrow','target':[x,y],'tail':[tx,ty],'color':'#00ffff','outline':'#051b26'}
  tile=Image.new('RGB',(340,490),'white');thumb=im.copy();thumb.thumbnail((336,448));tile.paste(thumb,((340-thumb.width)//2,38));ImageDraw.Draw(tile).text((5,6),name,font=font,fill='black');review.append(tile)
 aliases=[name.lower(),*[a.lower() for a in r['aliases']]]
 if name.endswith(' vein'):aliases += [name[:-5].lower(),name[:-5].lower()+' v.']
 if name.endswith(' veins'):aliases += [name[:-6].lower(),name[:-6].lower()+' vv.']
 explanation=f"{name}: drains — {r['drains']}. Empties into — {r['empties']}."+(' '+r['note'] if r['note'] else '')
 questions=[]
 def question(kind,prompt,correct,accepted,pool):
  accepted=list(dict.fromkeys([correct.lower(),*[a.lower() for a in accepted]]));others=[v for v in dict.fromkeys(pool) if v.lower() not in accepted]
  questions.append({'id':f"lab-{r['id']}-{kind}",'question':prompt,'questionKind':kind,'type':'multiple_choice','difficulty':'easy','options':[correct,*others[:3]],'correct':[0],'typedAnswers':accepted,'explanation':explanation,'requiresModelImage':True})
 if annotation:question('identification','Which vein is indicated by the cyan pointer?',name,aliases,[a['name'] for a in rows if a['region']==r['region']]+[a['name'] for a in rows])
 question('drains',f"What {'do' if name.endswith('veins') else 'does'} the {name.lower()} drain?",r['drains'],drain_aliases.get(name,[]),[a['drains'] for a in rows])
 ea=empty_aliases.get(name,[])
 if r['empties'].endswith(' vein'):ea += [r['empties'][:-5].lower(),r['empties'][:-5].lower()+' v.']
 if r['empties'].endswith(' veins'):ea += [r['empties'][:-1].lower(), r['empties'][:-6].lower()]
 if r['empties']=='Inferior vena cava':ea+=['ivc']
 if r['empties']=='Superior vena cava':ea+=['svc']
 if r['empties']=='Hepatic portal vein':ea+=['portal vein']
 question('empties',f"Which vessel or venous pathway receives blood from the {name.lower()}?",r['empties'],ea,[a['empties'] for a in rows])
 models.append({'id':r['id'],'name':name,'expectedImageFile':file,'verificationStatus':'ready' if annotation else 'reference-only','renderMethod':'original-photo-pointer-overlay' if annotation else 'unmodified-reference-photo','imageSha256':hashlib.sha256((assets/file).read_bytes()).hexdigest(),'sourceImageFile':f"veins/original-{r['photo']}.jpg",'sourceImageSize':size,'view':{'crop':[0,0,*size],'scale':1},'annotation':annotation,'questions':questions})
for page in range(math.ceil(len(review)/12)):
 sheet=Image.new('RGB',(1360,1470),'#eee')
 for i,tile in enumerate(review[page*12:(page+1)*12]):sheet.paste(tile,((i%4)*340,(i//4)*490))
 sheet.save(f'/workspace/work/veins-input/review-{page+1}.jpg',quality=94)
data={'course':'Anatomy and Physiology Lab','category':'Blood Vessels','modelGroup':'Veins','source':'Two original user-provided whole-body vessel model photos and supplied venous drainage reference pages. Obscured vessels receive facts only; identification markers are limited to distinct visible vessels.','models':models}
(ROOT/'study-data/lab-models/veins.json').write_text(json.dumps(data,indent=2)+'\n');print(len(models),'veins;',len(review),'identification cards;',sum(len(m['questions']) for m in models),'questions with both optional sections')
