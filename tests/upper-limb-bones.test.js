import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,labModelsMessage,labModeMessage,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/upper-limb-bones.json',import.meta.url)));
test('all 42 requested entries appear in Bones with the exact title and one ulnar-notch question',()=>{
 const set=LAB_SETS.find(s=>s.id==='upper-limb-bones');assert.equal(set.category,'bones');assert.equal(set.title,'Clavicle, Scapula, Humerus, Radius and Ulna');assert.equal(set.models.length,42);assert.equal(set.models.filter(m=>m.name==='Ulnar notch of radius').length,1);
 assert.ok(labModelsMessage('u','bones').components[0].toJSON().components[0].options.some(o=>o.value==='upper-limb-bones'));assert.ok(labModeMessage('u','upper-limb-bones').embeds[0].toJSON().description.length<=4096);
});
test('both modes resolve all original images and grade aliases without confusing adjacent bone features',()=>{
 for(const mode of ['typed','multiple_choice']){
  const qs=labQuestions('upper-limb-bones',mode);assert.equal(qs.length,42);assert.equal(new Set(qs.map(q=>q.id)).size,42);
  for(const q of qs){const m=data.models.find(m=>m.id===q.labModelId),asset=labModelImage(q);assert.ok(asset);const bytes=readFileSync(asset.path);assert.ok(bytes.length<8*1024*1024);assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);assert.equal(m.renderMethod,'user-provided-highlighted-image-unmodified');
   if(mode==='typed'){for(const a of m.questions[0].typedAnswers)assert.ok(gradeQuestion(q,a.toUpperCase()),`${m.name}: ${a}`);for(const n of data.models.filter(o=>o.name!==m.name).map(o=>o.name))assert.equal(gradeQuestion(q,n),false,`${m.name} rejects ${n}`);}
   else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],m.name);assert.ok(gradeQuestion(q,q.correct));}
  }
 }
 const qs=labQuestions('upper-limb-bones','typed');const q=n=>qs.find(q=>q.modelName===n);
 assert.ok(gradeQuestion(q('Clavicle'),'clavical'));assert.ok(gradeQuestion(q('Bicipital groove'),'intertubercular groove'));assert.ok(gradeQuestion(q('Glenoid cavity'),'glenoid fossa'));assert.ok(gradeQuestion(q('Styloid process of radius'),'radial styloid'));assert.equal(gradeQuestion(q('Styloid process of radius'),'ulnar styloid'),false);assert.equal(gradeQuestion(q('Coracoid process'),'coronoid process'),false);
});
