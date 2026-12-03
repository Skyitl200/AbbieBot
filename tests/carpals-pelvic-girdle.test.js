import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,labModelsMessage,labModeMessage,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/carpals-pelvic-girdle.json',import.meta.url)));
const names=['Distal phalanges','Middle phalanges','Proximal phalanges','Metacarpals','Scaphoid','Lunate','Triquetrum','Pisiform','Trapezium','Trapezoid','Capitate','Hamate','Pelvic girdle','Iliac crest','Ilium','Posterior superior iliac spine','Posterior inferior iliac spine','Greater sciatic notch','Ischial spine','Lesser sciatic notch','Ischium','Ischial tuberosity','Obturator foramen','Ischial ramus','Inferior pubic ramus','Pubis','Superior pubic ramus','Acetabulum','Iliac fossa'];
test('all 29 requested entries appear under Bones with the exact title and source mappings',()=>{
 const set=LAB_SETS.find(s=>s.id==='carpals-pelvic-girdle');assert.equal(set.category,'bones');assert.equal(set.title,'Carpals, and Pelvic girdle');assert.deepEqual(set.models.map(m=>m.name),names);
 assert.ok(labModelsMessage('u','bones').components[0].toJSON().components[0].options.some(o=>o.value==='carpals-pelvic-girdle'));assert.ok(labModeMessage('u','carpals-pelvic-girdle').embeds[0].toJSON().description.length<=4096);
 assert.equal(data.models[22].sourceUpload,'23.jpg');assert.equal(data.models[26].sourceUpload,'27.jpg');
});
test('both modes attach original images and grade aliases without confusing nearby bones and landmarks',()=>{
 for(const mode of ['typed','multiple_choice']){
  const qs=labQuestions('carpals-pelvic-girdle',mode);assert.equal(qs.length,29);assert.equal(new Set(qs.map(q=>q.id)).size,29);
  for(const q of qs){const m=data.models.find(m=>m.id===q.labModelId),asset=labModelImage(q);assert.ok(asset);const bytes=readFileSync(asset.path);assert.ok(bytes.length<8*1024*1024);assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);
   if(mode==='typed'){for(const a of m.questions[0].typedAnswers)assert.ok(gradeQuestion(q,a.toUpperCase()),a);for(const n of names.filter(n=>n!==m.name))assert.equal(gradeQuestion(q,n),false,`${m.name} rejects ${n}`);}
   else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],m.name);assert.ok(gradeQuestion(q,q.correct));}
  }
 }
 const qs=labQuestions('carpals-pelvic-girdle','typed'),q=n=>qs.find(q=>q.modelName===n);assert.ok(gradeQuestion(q('Distal phalanges'),'distal phalanx'));assert.ok(gradeQuestion(q('Trapezoid'),'trapeziod'));assert.equal(gradeQuestion(q('Trapezoid'),'trapezium'),false);assert.ok(gradeQuestion(q('Posterior superior iliac spine'),'PSIS'));assert.equal(gradeQuestion(q('Posterior superior iliac spine'),'PIIS'),false);
});
test('mnemonic cues are explanations rather than accepted anatomical answers',()=>{
 const qs=labQuestions('carpals-pelvic-girdle','typed');for(const [name,word] of [['Scaphoid','Sarah'],['Lunate','left'],['Hamate','home']])assert.equal(gradeQuestion(qs.find(q=>q.modelName===name),word),false);
 assert.match(data.models[1].questions[0].explanation,/thumb has no middle phalanx/i);
});
