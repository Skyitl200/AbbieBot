import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,labQuestions,labModelImage,labModeMessage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const id='pig-anatomy';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/pig-anatomy.json',import.meta.url)));
test('expanded pig vessel set supports both modes and personal exclusions',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.title,'Pig Dissection of Veins and Arteries');assert.equal(set.category,'blood-vessels');assert.equal(set.models.length,35);
 assert.equal(set.pendingStructures.length,13);assert.ok(set.pendingStructures.includes('Ductus arteriosus'));assert.ok(!set.pendingStructures.includes('Umbilical vein'));
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.custom_id===`study:configurelab:u:${id}`));
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions(id,mode);assert.equal(qs.length,22);for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed'){for(const a of q.answers)assert.ok(gradeQuestion(q,a),a);}else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}}
 const qs=labQuestions(id,'typed');const left=qs.find(q=>q.modelName==='Left common carotid artery');assert.equal(gradeQuestion(left,'right common carotid artery'),false);assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Left renal vein'),'renal artery'),false);
});
test('all cards retain the supplied full image and valid distinct pointer targets',()=>{
 const hash=p=>createHash('sha256').update(readFileSync(new URL('../study-assets/lab-models/'+p,import.meta.url))).digest('hex');assert.equal(hash(data.sourceImageFile),data.sourceImageSha256);assert.deepEqual(data.sourceImageSize,[864,1152]);
 const ready=data.models.filter(m=>m.annotation);assert.equal(new Set(ready.map(m=>m.annotation.target.join(','))).size,22);
 for(const m of data.models){assert.equal(hash(m.expectedImageFile),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,864,1152],scale:1});if(!m.annotation){assert.equal(m.questions.length,0);continue;}for(const [x,y] of [m.annotation.target,m.annotation.tail])assert.ok(x>=0&&x<864&&y>=0&&y<1152);}
});
test('textbook and veterinary vena cava names are interchangeable',()=>{
 const qs=labQuestions(id,'typed');const cranial=qs.find(q=>q.modelName==='Cranial vena cava');const caudal=qs.find(q=>q.modelName==='Caudal vena cava');
 for(const answer of ['superior vena cava','anterior vena cava'])assert.ok(gradeQuestion(cranial,answer));
 for(const answer of ['inferior vena cava','posterior vena cava','inferior posterior vena cava'])assert.ok(gradeQuestion(caudal,answer));
 assert.equal(gradeQuestion(cranial,'inferior vena cava'),false);assert.equal(gradeQuestion(caudal,'superior vena cava'),false);
});
