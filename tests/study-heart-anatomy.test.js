import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,labQuestions,labModelImage,labModeMessage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const id='heart-anatomy';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/heart-anatomy.json',import.meta.url)));
test('heart anatomy has 15 active textbook structures with both quiz modes and personal selection',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.title,'3D Heart Anatomy');assert.equal(set.category,'heart');assert.equal(set.models.length,22);assert.equal(set.pendingStructures.length,7);assert.ok(set.pendingStructures.includes('Pulmonary valve'));
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.custom_id===`study:configurelab:u:${id}`));
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions(id,mode);assert.equal(qs.length,15);for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a),a);else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}}
 const qs=labQuestions(id,'typed');assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Bicuspid valve'),'mitral valve'));assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Tricuspid valve'),'right AV valve'));assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Right ventricle'),'left ventricle'),false);assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Pectinate muscles'),'trabeculae carneae'),false);
});
test('full original framing is preserved and hidden structures have no speculative marker questions',()=>{
 const hash=p=>createHash('sha256').update(readFileSync(new URL('../study-assets/lab-models/'+p,import.meta.url))).digest('hex');assert.equal(hash(data.sourceImageFile),data.sourceImageSha256);assert.deepEqual(data.sourceImageSize,[2160,2880]);
 for(const m of data.models){assert.equal(hash(m.expectedImageFile),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,2160,2880],scale:1});if(!m.annotation){assert.equal(m.questions.length,0);continue;}for(const [x,y] of (m.annotation.kind==='ellipse' ? [[m.annotation.bounds[0],m.annotation.bounds[1]],[m.annotation.bounds[2],m.annotation.bounds[3]]] : [m.annotation.target,m.annotation.tail]))assert.ok(x>=0&&x<2160&&y>=0&&y<2880);}
});

test('endocardium is removed and all four chamber questions use circles',()=>{
 assert.ok(!data.models.some(m=>m.name==='Endocardium'));
 const chambers=['Right atrium','Left atrium','Right ventricle','Left ventricle'];
 assert.equal(data.models.filter(m=>m.annotation?.kind==='ellipse').length,4);
 for(const name of chambers){const m=data.models.find(m=>m.name===name);assert.equal(m.annotation.kind,'ellipse');assert.match(m.questions[0].question,/chamber is circled/);}
});
