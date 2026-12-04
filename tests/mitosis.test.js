import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,labModelsMessage,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const set=LAB_SETS.find(s=>s.id==='mitosis');
test('Mitosis is available in Histology with the four photographed stages',()=>{
 assert.equal(set.category,'histology');
 assert.deepEqual(set.models.map(m=>m.name),['Prophase','Metaphase','Anaphase','Telophase']);
 assert.ok(labModelsMessage('u','histology').components[0].toJSON().components[0].options.some(o=>o.value==='mitosis'));
});
test('both mitosis modes resolve original images and distinguish stages',()=>{
 for(const mode of ['multiple_choice','typed']){
  const qs=labQuestions('mitosis',mode);assert.equal(qs.length,4);
  for(const q of qs){
   const m=set.models.find(m=>m.id===q.labModelId),asset=labModelImage(q);assert.ok(asset);
   assert.equal(createHash('sha256').update(readFileSync(asset.path)).digest('hex'),m.imageSha256);
   if(mode==='typed'){
    for(const a of m.questions[0].typedAnswers)assert.ok(gradeQuestion(q,a.toUpperCase()));
    for(const other of set.models.filter(o=>o.id!==m.id))assert.equal(gradeQuestion(q,other.name),false);
   }else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],m.name);}
  }
 }
 assert.ok(gradeQuestion(labQuestions('mitosis','typed').find(q=>q.modelName==='Metaphase'),'metaphse'));
});
