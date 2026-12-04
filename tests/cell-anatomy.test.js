import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PNG} from 'pngjs';
import {LAB_SETS,labModelsMessage,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const set=LAB_SETS.find(s=>s.id==='cell-anatomy');
test('cell model offers all twelve requested structures in Cells',()=>{
 assert.equal(set.title,'3D Anatomy of the Cell Model');assert.equal(set.category,'cells');
 assert.deepEqual(set.models.map(m=>m.name),['Chromatin','Nucleus','Smooth endoplasmic reticulum','Rough endoplasmic reticulum','Golgi apparatus','Centrioles','Lysosome','Plasma membrane','Mitochondria','Nucleolus','Nuclear envelope','Nuclear pores']);
 assert.ok(labModelsMessage('u','cells').components[0].toJSON().components[0].options.some(o=>o.value==='cell-anatomy'));
 assert.equal(set.models.find(m=>m.name==='Nucleus').annotation.kind,'ellipse');
});
test('cell questions keep full-size photos, explain functions and distinguish typed answers',()=>{
 for(const mode of ['multiple_choice','typed']){
  const qs=labQuestions('cell-anatomy',mode);assert.equal(qs.length,12);
  for(const q of qs){
   const m=set.models.find(m=>m.id===q.labModelId),asset=labModelImage(q);assert.ok(asset);
   const bytes=readFileSync(asset.path);assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);
   const png=PNG.sync.read(bytes);assert.deepEqual([png.width,png.height],[794,1024]);
   assert.ok(q.explanation.length>40);
   if(mode==='typed'){
    for(const a of m.questions[0].typedAnswers)assert.ok(gradeQuestion(q,a.toUpperCase()),a);
    for(const other of set.models.filter(o=>o.id!==m.id))assert.equal(gradeQuestion(q,other.name),false,`${m.name} rejects ${other.name}`);
   }else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],m.name);}
  }
 }
 assert.ok(gradeQuestion(labQuestions('cell-anatomy','typed').find(q=>q.modelName==='Mitochondria'),'mitochodria'));
});
