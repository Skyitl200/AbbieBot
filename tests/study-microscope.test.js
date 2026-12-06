import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LAB_SETS, LAB_CATEGORIES, labQuestions, labModelImage, labModelsMessage, labModeMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
import { enabledQuestions } from '../src/services/study/questionPreferences.js';
const id='compound-microscope';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/compound-microscope.json',import.meta.url)));
test('microscope has all twelve parts, functions, both modes and personal selections',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.category,'histology');assert.equal(set.title,'Anatomy of the Compound Microscope');
 assert.ok(LAB_CATEGORIES.some(c=>c.title==='Microscope and Histology'));
 assert.deepEqual(set.models.map(m=>m.name),['Ocular lens','Revolving nosepiece','Objective lens','Stage','Mechanical stage','Iris diaphragm','Coarse adjustment','Fine adjustment','Condenser','Light intensity knob','Base','Collector lens']);
 assert.ok(labModelsMessage('u','histology').components[0].toJSON().components[0].options.some(o=>o.value===id));
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.custom_id===`study:configurelab:u:${id}`));
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions(id,mode);assert.equal(qs.length,12);
 for(const q of qs){assert.ok(labModelImage(q));assert.ok(q.explanation.length>30);if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a));else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}
 assert.equal(enabledQuestions(qs,{'lab-compound-microscope-01':{}}).length,11);assert.equal(enabledQuestions(qs,{}).length,12);
 }
 const qs=labQuestions(id,'typed');assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Revolving nosepiece'),'revolving nose piece'));assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Fine adjustment'),'coarse adjustment'),false);
});
test('source photo and full-frame cyan pointer cards have verified hashes and valid locations',()=>{
 const hash=p=>createHash('sha256').update(readFileSync(new URL('../study-assets/lab-models/'+p,import.meta.url))).digest('hex');
 assert.equal(hash(data.sourceImageFile),data.sourceImageSha256);assert.deepEqual(data.sourceImageSize,[768,1024]);
 for(const m of data.models){assert.equal(hash(m.expectedImageFile),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,...data.sourceImageSize],scale:1});assert.equal(m.annotation.color,'#00ffff');for(const [x,y] of [m.annotation.target,m.annotation.tail])assert.ok(x>=0&&x<768&&y>=0&&y<1024);}
});
