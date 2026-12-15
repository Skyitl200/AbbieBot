import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,LAB_CATEGORIES,labQuestions,labModelImage,labModeMessage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const id='cardiac-conduction';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/cardiac-conduction.json',import.meta.url)));
test('seven textbook structures work in both modes under Heart',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.title,'Cardiac Conduction 3D Model');assert.equal(set.category,'heart');assert.ok(LAB_CATEGORIES.some(c=>c.id==='heart'));
 assert.deepEqual(set.models.map(m=>m.name),['SA node','AV node','AV bundle','Right bundle branch','Left bundle branch','Purkinje fibers','Interventricular septum']);
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.custom_id===`study:configurelab:u:${id}`));
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions(id,mode);assert.equal(qs.length,7);for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a),a);else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}}
 const qs=labQuestions(id,'typed');assert.ok(gradeQuestion(qs.find(q=>q.modelName==='AV bundle'),'bundle of His'));assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Right bundle branch'),'left bundle branch'),false);
 for(const name of ['SA node','AV node']){const q=qs.find(q=>q.modelName===name);assert.match(q.question,/normally located in the region/);assert.match(q.explanation,/not separately colored/);}
});
test('source and cards retain full native framing with verified image hashes',()=>{
 const hash=p=>createHash('sha256').update(readFileSync(new URL('../study-assets/lab-models/'+p,import.meta.url))).digest('hex');assert.equal(hash(data.sourceImageFile),data.sourceImageSha256);assert.deepEqual(data.sourceImageSize,[790,1024]);
 for(const m of data.models){assert.equal(hash(m.expectedImageFile),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,790,1024],scale:1});for(const [x,y] of [m.annotation.target,m.annotation.tail])assert.ok(x>=0&&x<790&&y>=0&&y<1024);}
});
