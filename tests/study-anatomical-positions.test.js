import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import quiz from '../src/commands/Community/quiz.js';
import testCommand from '../src/commands/Community/test.js';
import { LAB_SETS, LAB_CATEGORIES, labQuestions, labModelImage, labModelsMessage, labModeMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
import { enabledQuestions } from '../src/services/study/questionPreferences.js';
import { createQuestionSelection, selectionMessage } from '../src/services/study/questionSelection.js';
const id='anatomical-positions';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/anatomical-positions.json',import.meta.url)));
test('quiz routes to lab with all 67 items, both modes and individual selection',()=>{
 assert.equal(quiz.execute,testCommand.execute);assert.equal(quiz.data.name,'quiz');
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.category,'anatomical-terminology');assert.equal(set.models.length,67);
 assert.ok(LAB_CATEGORIES.some(c=>c.title==='Anatomical Terminology'));
 assert.ok(labModelsMessage('u',set.category).components[0].toJSON().components[0].options.some(o=>o.value===id));
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.custom_id===`study:configurelab:u:${id}`));
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions(id,mode);assert.equal(qs.length,67);
 for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a),`${q.modelName}: ${a}`);else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}
 assert.equal(enabledQuestions(qs,{'lab-anatomical-positions-01':{}}).length,66);assert.equal(enabledQuestions(qs,{}).length,67);
 }
 const ctx=createQuestionSelection('g','u',labQuestions(id,'multiple_choice'),{title:set.title});
 assert.equal(Array.from({length:7},(_,i)=>selectionMessage(ctx,{},i).components[0].toJSON().components[0].options).flat().length,67);
 const byName=n=>data.models.find(m=>m.name===n).questions[0];
 assert.match(byName('Orbital region').explanation,/eye/);assert.match(byName('Otic region').explanation,/ear/);
 assert.match(byName('Proximal').explanation,/attachment/);
 const typed=labQuestions(id,'typed');assert.equal(gradeQuestion(typed.find(q=>q.modelName==='Median plane'),'sagittal plane'),false);
 for(const [name,opposite] of [['Left lower quadrant','right lower quadrant'],['Superior','inferior'],['Prone position','supine']])assert.equal(gradeQuestion(typed.find(q=>q.modelName===name),opposite),false);
});
test('67 source images retain full framing and verified bytes',()=>{
 assert.equal(new Set(data.models.map(m=>m.expectedImageFile)).size,67);
 for(const m of data.models){const bytes=readFileSync(new URL('../study-assets/lab-models/'+m.expectedImageFile,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,...m.sourceImageSize],scale:1});}
});
