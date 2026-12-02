import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LAB_SETS, LAB_CATEGORIES, labQuestions, labModelImage, labModelsMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
const data = JSON.parse(readFileSync(new URL('../study-data/lab-models/head-bones-fetal-skull.json', import.meta.url)));
test('head bones set is selectable under Bones with both answer modes and missing fontanelle disclosed', () => {
 const set=LAB_SETS.find(s=>s.id==='head-bones-fetal-skull');
 assert.equal(set.title,'Bones of the Head + Fetal Skull'); assert.equal(set.category,'bones');
 assert.ok(LAB_CATEGORIES.some(c=>c.id==='bones')); assert.deepEqual(set.pendingStructures,['Posterior fontanelle']);
 assert.ok(labModelsMessage('student','bones').components[0].toJSON().components[0].options.some(o=>o.value===set.id));
 for(const mode of ['multiple_choice','typed']) {
  const qs=labQuestions(set.id,mode);assert.equal(qs.length,59);
  for(const q of qs){assert.ok(labModelImage(q)); if(mode==='typed') for(const a of q.answers) assert.ok(gradeQuestion(q,a),`${q.modelName}: ${a}`); else {assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}
 }
 const qs=labQuestions(set.id,'typed');assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Coronal suture'),'metopic suture'),false);
});
test('all supplied marked images retain original bytes and full native framing',()=>{
 assert.equal(new Set(data.models.map(m=>m.expectedImageFile)).size,59);
 for(const m of data.models){const bytes=readFileSync(new URL('../study-assets/lab-models/'+m.expectedImageFile,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,...m.sourceImageSize],scale:1});assert.equal(m.renderMethod,'user-provided-marked-photo-unmodified');}
});
