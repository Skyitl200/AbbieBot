import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,labModelsMessage,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/osteo-bone.json',import.meta.url)));
test('osteo set includes all 13 supplied entries under Bones with three lamella practice locations',()=>{
 const set=LAB_SETS.find(s=>s.id==='osteo-bone');assert.equal(set.title,'3D Osteo Bone Diagram');assert.equal(set.category,'bones');assert.equal(set.models.length,13);assert.equal(set.models.filter(m=>m.name==='Concentric lamellae').length,3);assert.ok(labModelsMessage('u','bones').components[0].toJSON().components[0].options.some(o=>o.value==='osteo-bone'));
});
test('both modes resolve all images and accept case-insensitive aliases without mixing structures',()=>{
 for(const mode of ['typed','multiple_choice']){
 const qs=labQuestions('osteo-bone',mode);assert.equal(qs.length,13);assert.equal(new Set(qs.map(q=>q.id)).size,13);
 for(const q of qs){const m=data.models.find(m=>m.id===q.labModelId),asset=labModelImage(q);assert.ok(asset);const bytes=readFileSync(asset.path);assert.ok(bytes.length<8*1024*1024);assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);
 if(mode==='typed'){for(const a of m.questions[0].typedAnswers)assert.ok(gradeQuestion(q,a.toUpperCase()),a);for(const n of [...new Set(data.models.filter(o=>o.name!==m.name).map(o=>o.name))])assert.equal(gradeQuestion(q,n),false,`${m.name} rejects ${n}`);}
 else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],m.name);assert.ok(gradeQuestion(q,q.correct));}}
 }
 const qs=labQuestions('osteo-bone','typed');assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Central (Haversian) canal'),'haversian canal'));assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Concentric lamellae'),'concentric lamella'));assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Spongy bone'),'trabecular bone'));
});
test('spongy bone is directly marked and invisible nerve is taught as canal contents',()=>{
 const s=data.models.find(m=>m.name==='Spongy bone');assert.equal(s.targetType,'identification');assert.ok(s.annotation.tip[0]<600);
 const n=data.models.find(m=>m.name==='Nerve and artery');assert.match(n.questions[0].question,/normally travel/);assert.match(n.questions[0].explanation,/separate nerve is not distinguishable/);
});

test('third photo is exclusive to spongy bone and every other location uses one of the two new angles',()=>{
 for(const m of data.models){
  if(m.name==='Spongy bone')assert.equal(m.sourceImageFile,'osteo-bone-original.png');
  else assert.ok(['osteo-bone-omg1.png','osteo-bone-omg2.png'].includes(m.sourceImageFile),m.name);
 }
 assert.ok(data.models.some(m=>m.sourceImageFile==='osteo-bone-omg1.png'));
 assert.ok(data.models.some(m=>m.sourceImageFile==='osteo-bone-omg2.png'));
});
