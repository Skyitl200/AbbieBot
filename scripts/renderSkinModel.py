"""Render full-frame skin-model quiz cards from the uploaded classroom model."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import hashlib,json,math
ROOT=Path(__file__).resolve().parents[1];assets=ROOT/'study-assets/lab-models';source=assets/'skin-model/original.jpg';original=Image.open(source).convert('RGB')
# Locations use the 1100-pixel-wide inspection image; original photo framing is retained.
rows=[
 ('Epidermis',(668,117),(680,49),['epidermis'],'The epidermis is the outer epithelial layer of the skin, superficial to the dermis.'),
 ('Dermis',(794,247),(825,207),['dermis'],'The dermis is the connective tissue layer beneath the epidermis. It contains vessels, nerves, glands and hair structures.'),
 ('Hypodermis',(651,470),(660,547),['hypodermis','subcutaneous layer','subcutaneous tissue','subcutis','superficial fascia'],'The hypodermis is the subcutaneous layer beneath the dermis. It contains abundant adipose tissue and is not part of the skin proper.'),
 ('Hair shaft',(229,24),(294,30),['hair shaft','shaft of hair'],'The hair shaft is the portion of the hair extending above the skin surface.'),
 ('Hair root',(332,281),(285,247),['hair root','root of hair'],'The hair root is the part of the hair below the skin surface, enclosed by the follicle.'),
 ('Hair follicle',(355,264),(399,282),['hair follicle','follicle'],'The hair follicle is the epithelial sheath surrounding the hair root.'),
 ('Hair bulb',(296,389),(243,407),['hair bulb','bulb of hair'],'The hair bulb is the expanded base of the hair root, where the hair matrix surrounds the dermal papilla.'),
 ('Sebaceous gland',(162,169),(238,144),['sebaceous gland','sebaceous glands','oil gland'],'The sebaceous gland secretes sebum into a hair follicle, lubricating hair and skin.'),
 ('Arrector pili muscle',(214,229),(219,292),['arrector pili muscle','arrector pili','piloerector muscle'],'The arrector pili is the small smooth muscle attached to a hair follicle. Its contraction raises the hair and produces goose bumps.'),
 ('Sweat gland',(723,269),(653,298),['sweat gland','sudoriferous gland','eccrine sweat gland','merocrine sweat gland'],'The coiled eccrine sweat gland produces watery sweat that reaches the surface through a duct and helps cool the body.'),
 ('Sweat duct',(701,184),(748,203),['sweat duct','sudoriferous duct','eccrine duct'],'The sweat duct carries sweat from the coiled secretory gland toward the skin surface.'),
 ('Sweat pore',(695,99),(649,48),['sweat pore','sweat gland pore','sudoriferous pore'],'The sweat pore is the opening of a sweat duct at the skin surface.'),
 ('Adipose tissue',(523,435),(564,449),['adipose tissue','adipose','fat','fat tissue'],'Adipose tissue is the yellow lobulated fat in the subcutaneous layer. It stores energy, cushions tissues and provides insulation.'),
 ('Pacinian corpuscle',(890,449),(980,475),['pacinian corpuscle','lamellated corpuscle','lamellar corpuscle','pacinian','pacini corpuscle'],'The Pacinian (lamellated) corpuscle is the deep, onion-shaped sensory receptor that responds to vibration and deep pressure.'),
 ('Sensory nerve fiber',(785,276),(844,293),['sensory nerve fiber','nerve fiber','sensory nerve','nerve','cutaneous nerve fiber'],'The branching nerve fibers carry sensory signals from the skin toward the nervous system.'),
 ('Blood vessel',(318,148),(342,122),['blood vessel','blood vessels','cutaneous blood vessel'],'Blood vessels in the dermis supply tissues and help regulate temperature. The epidermis itself is avascular.'),
 ('Stratum corneum',(833,75),(806,19),['stratum corneum','cornified layer','horny layer'],'The stratum corneum is the outermost epidermal layer of flattened, keratinized cells. It is especially thick in the enlarged thick-skin section of this model.'),
]
data={'course':'Anatomy and Physiology Lab','category':'Integumentary System','modelGroup':'3D Skin Model','source':'Original uploaded classroom skin model photo. Standard visible structures identified without changing photo framing.','sourceImageFile':'skin-model/original.jpg','sourceImageSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceImageSize':list(original.size),'models':[]};review=[]
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17);scale=original.width/1100
for i,(name,target,tail,aliases,explanation) in enumerate(rows,1):
 im=original.copy();d=ImageDraw.Draw(im);x,y=[round(v*scale) for v in target];tx,ty=[round(v*scale) for v in tail];length=math.hypot(x-tx,y-ty);ux=(x-tx)/length;uy=(y-ty)/length;base=(x-ux*35,y-uy*35)
 d.line([(tx,ty),base],fill='#051b26',width=17);d.line([(tx,ty),base],fill='#00ffff',width=10);d.polygon([(x,y),(base[0]-uy*15,base[1]+ux*15),(base[0]+uy*15,base[1]-ux*15)],fill='#00ffff',outline='#051b26',width=4)
 file=f'skin-model/sk-{i:02}.jpg';im.save(assets/file,quality=94,subsampling=0,optimize=True)
 others=[r[0] for r in rows if r[0]!=name];offset=i%len(others);others=others[offset:]+others[:offset]
 data['models'].append({'id':f'skin-model-{i:02}','name':name,'expectedImageFile':file,'verificationStatus':'ready','renderMethod':'original-photo-pointer-overlay','imageSha256':hashlib.sha256((assets/file).read_bytes()).hexdigest(),'annotation':{'kind':'arrow','target':[x,y],'tail':[tx,ty],'color':'#00ffff','outline':'#051b26'},'view':{'crop':[0,0,*original.size],'scale':1},'questions':[{'id':f'lab-skin-model-{i:02}','question':'Which structure is indicated by the cyan pointer?','type':'multiple_choice','difficulty':'easy','options':[name,*others[:3]],'correct':[0],'typedAnswers':aliases,'explanation':explanation,'requiresModelImage':True}]})
 tile=Image.new('RGB',(550,320),'white');thumb=im.copy();thumb.thumbnail((546,282));tile.paste(thumb,(2,35));ImageDraw.Draw(tile).text((8,7),name,font=font,fill='black');review.append(tile)
sheet=Image.new('RGB',(1650,1920),'#eee')
for i,tile in enumerate(review):sheet.paste(tile,((i%3)*550,(i//3)*320))
sheet.save('/workspace/work/skin-input/preview.jpg',quality=94)
(ROOT/'study-data/lab-models/skin-model.json').write_text(json.dumps(data,indent=2)+'\n')
