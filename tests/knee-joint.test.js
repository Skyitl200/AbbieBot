import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PNG} from 'pngjs';
import {LAB_SETS,LAB_CATEGORIES,labModelsMessage,labModeMessage,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/knee-joint.json',import.meta.url)));
test('eleven requested locations across eight structures appear under Joints',()=>{
 const set=LAB_SETS.find(s=>s.id==='knee-joint');assert.equal(set.category,'joints');assert.equal(set.title,'3D Knee Joint Anatomy (Synovial Joints)');assert.equal(set.models.length,11);assert.equal(new Set(set.models.map(m=>m.name)).size,8);
 assert.ok(LAB_CATEGORIES.some(c=>c.id==='joints'));assert.ok(labModelsMessage('u','joints').components[0].toJSON().components[0].options.some(o=>o.value==='knee-joint'));assert.ok(labModeMessage('u','knee-joint').embeds[0].toJSON().description.length<=4096);
 for(const name of ['Tibial collateral ligament','Fibular collateral ligament','Lateral meniscus'])assert.deepEqual(set.models.filter(m=>m.name===name).map(m=>m.sourceView).sort(),['anterior','posterior']);
});
test('every question attaches only its selected native-resolution view in both answer modes',()=>{
 for(const mode of ['typed','multiple_choice']){
 const qs=labQuestions('knee-joint',mode);assert.equal(qs.length,11);assert.equal(new Set(qs.map(q=>q.id)).size,11);
 for(const q of qs){const m=data.models.find(m=>m.id===q.labModelId),asset=labModelImage(q);assert.ok(asset);const bytes=readFileSync(asset.path);assert.ok(bytes.length<8*1024*1024);assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);const im=PNG.sync.read(bytes);assert.equal(im.width,m.sourceView==='posterior'?630:344);assert.equal(im.height,683);assert.deepEqual(m.view.crop,m.sourceView==='posterior'?[0,0,630,683]:[680,0,1024,683]);
 if(mode==='typed'){for(const a of m.questions[0].typedAnswers)assert.ok(gradeQuestion(q,a.toUpperCase()),`${m.id}: ${a}`);for(const n of [...new Set(data.models.filter(o=>o.name!==m.name).map(o=>o.name))])assert.equal(gradeQuestion(q,n),false,`${m.name} rejects ${n}`);}
 else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],m.name);assert.ok(gradeQuestion(q,q.correct));}}
 }
});
test('aliases distinguish collateral sides and cruciates while condyle prompts explicitly mean femur',()=>{
 const qs=labQuestions('knee-joint','typed');for(const q of qs.filter(q=>q.modelName==='Tibial collateral ligament')){assert.ok(gradeQuestion(q,'MCL'));assert.equal(gradeQuestion(q,'LCL'),false);}
 for(const q of qs.filter(q=>q.modelName.includes('condyle')))assert.match(q.question,/femoral/);
 const acl=qs.find(q=>q.modelName.includes('(ACL)'));assert.ok(gradeQuestion(acl,'ACL'));assert.equal(gradeQuestion(acl,'PCL'),false);
});
