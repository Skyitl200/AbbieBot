import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,labModelsMessage,labModeMessage,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/vertebrae-spine.json',import.meta.url)));
test('all 52 requested entries are included under Bones with distinct question IDs',()=>{
 const set=LAB_SETS.find(s=>s.id==='vertebrae-spine');assert.equal(set.category,'bones');assert.equal(set.title,'Vertebrae, and Spine');assert.equal(set.models.length,52);
 assert.ok(labModelsMessage('u','bones').components[0].toJSON().components[0].options.some(o=>o.value==='vertebrae-spine'));
 assert.ok(labModeMessage('u','vertebrae-spine').embeds[0].toJSON().description.length<=4096);
 assert.equal(data.models.filter(m=>m.name==='Atlas').length,2);assert.equal(data.models.filter(m=>m.name==='Axis').length,2);assert.equal(data.models.filter(m=>m.name==='Body').length,2);
});
test('both modes attach preserved images and accept case-insensitive aliases without confusing different structures',()=>{
 for(const mode of ['typed','multiple_choice']){
  const qs=labQuestions('vertebrae-spine',mode);assert.equal(qs.length,52);assert.equal(new Set(qs.map(q=>q.id)).size,52);
  for(const q of qs){const m=data.models.find(m=>m.id===q.labModelId),asset=labModelImage(q);assert.ok(asset);const bytes=readFileSync(asset.path);assert.ok(bytes.length<8*1024*1024);assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);
   if(mode==='typed'){for(const a of m.questions[0].typedAnswers)assert.ok(gradeQuestion(q,a.toUpperCase()),`${q.id}: ${a}`);for(const n of [...new Set(data.models.filter(o=>o.name!==m.name).map(o=>o.name))])assert.equal(gradeQuestion(q,n),false,`${m.name} rejects ${n}`);}
   else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],m.name);assert.ok(gradeQuestion(q,q.correct));}
  }
 }
 const qs=labQuestions('vertebrae-spine','typed');assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Median sacral crest'),'medial sacral crest'));assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Intervertebral foramen'),'intervertebral foamen'));
});
test('inferior costal facet comparison explicitly distinguishes the highlighted superior costal facet',()=>{
 const m=data.models[41];assert.equal(m.name,'Inferior costal facet');assert.equal(m.sourceUpload,'Add40.jpg');assert.equal(m.targetType,'location-comparison');assert.match(m.questions[0].question,/highlight marks the superior costal facet/);assert.match(m.questions[0].question,/INFERIOR/);
 assert.equal(data.models[10].sourceUpload,'Add1.png');assert.equal(data.models[42].sourceUpload,'Add44.jpg');assert.equal(data.models[51].sourceUpload,'Add53.png');
});
