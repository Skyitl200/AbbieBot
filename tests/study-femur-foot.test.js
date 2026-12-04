import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LAB_SETS, labQuestions, labModelImage, labModelsMessage, labModeMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
import { enabledQuestions } from '../src/services/study/questionPreferences.js';
import { createQuestionSelection, selectionMessage } from '../src/services/study/questionSelection.js';
const id='femur-tibia-fibula-foot';
test('34 leg/foot structures are selectable in Bones with personal toggles and both answer modes',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.category,'bones');assert.equal(set.models.length,34);
 assert.ok(labModelsMessage('u','bones').components[0].toJSON().components[0].options.some(o=>o.value===id));
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.label==='Choose bones'));
 for(const mode of ['typed','multiple_choice']){
  const qs=labQuestions(id,mode);assert.equal(qs.length,34);
  for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a),`${q.modelName}: ${a}`);else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}
  assert.equal(enabledQuestions(qs,{'lab-femur-foot-01':{}}).length,33);assert.equal(enabledQuestions(qs,{}).length,34);
 }
 const qs=labQuestions(id,'typed');
 for(const bone of ['femur','tibia']){const q=qs.find(q=>q.modelName===`Lateral condyle of ${bone}`);assert.match(q.question,new RegExp(bone));assert.ok(gradeQuestion(q,'lateral condyle'));assert.equal(gradeQuestion(q,`medial condyle of ${bone}`),false);}
 assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Distal phalanges'),'distal phalanx'));
 const ctx=createQuestionSelection('g','u',qs,{title:set.title,itemLabel:'bones'});
 assert.equal(Array.from({length:4},(_,i)=>selectionMessage(ctx,{},i).components[0].toJSON().components[0].options).flat().length,34);
});
test('all 34 original photos are unchanged with full framing and unique assets',()=>{
 const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/femur-tibia-fibula-foot.json',import.meta.url)));
 assert.equal(new Set(data.models.map(m=>m.expectedImageFile)).size,34);
 for(const m of data.models){const bytes=readFileSync(new URL('../study-assets/lab-models/'+m.expectedImageFile,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,...m.sourceImageSize],scale:1});}
});
