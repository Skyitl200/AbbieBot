import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LAB_SETS, labQuestions, labModelImage, labModelsMessage, labModeMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
import { enabledQuestions } from '../src/services/study/questionPreferences.js';
const id='long-bone-parts';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/long-bone-parts.json',import.meta.url)));
test('all eleven long bone structures are in Bones with both modes and personal selection',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.title,'3D Parts of the Long Bone');assert.equal(set.category,'bones');
 assert.deepEqual(set.models.map(m=>m.name),['Epiphyseal line','Spongy bone','Articular cartilage','Red bone marrow','Periosteum','Compact bone','Yellow bone marrow','Endosteum','Distal epiphysis','Diaphysis','Proximal epiphysis']);
 assert.ok(labModelsMessage('u','bones').components[0].toJSON().components[0].options.some(o=>o.value===id));
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.label==='Choose bones'));
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions(id,mode);assert.equal(qs.length,11);
 for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a));else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}
 assert.equal(enabledQuestions(qs,{'lab-long-bone-parts-01':{}}).length,10);assert.equal(enabledQuestions(qs,{}).length,11);
 }
 const qs=labQuestions(id,'typed');assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Proximal epiphysis'),'distal epiphysis'),false);
});
test('full native framing, source hash and eight pointers/three region brackets are preserved',()=>{
 const hash=p=>createHash('sha256').update(readFileSync(new URL('../study-assets/lab-models/'+p,import.meta.url))).digest('hex');
 assert.equal(hash(data.sourceImageFile),data.sourceImageSha256);assert.deepEqual(data.sourceImageSize,[1024,1024]);
 assert.equal(data.models.filter(m=>m.annotation.kind==='arrow').length,8);assert.equal(data.models.filter(m=>m.annotation.kind==='bracket').length,3);
 for(const m of data.models){assert.equal(hash(m.expectedImageFile),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,1024,1024],scale:1});for(const [x,y] of m.annotation.points||[m.annotation.target,m.annotation.tail]){assert.ok(x>=0&&x<1024&&y>=0&&y<1024);}assert.equal(m.annotation.color,'#00ffff');}
});
