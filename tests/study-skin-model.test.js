import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LAB_SETS, LAB_CATEGORIES, labQuestions, labModelImage, labModelsMessage, labModeMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
import { enabledQuestions } from '../src/services/study/questionPreferences.js';
const id='skin-model';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/skin-model.json',import.meta.url)));
test('skin model has 11 requested structures in Integumentary with both modes and personal selection',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.title,'3D Skin Model');assert.equal(set.category,'integumentary');assert.equal(set.models.length,11);
 assert.deepEqual(set.models.map(m=>m.name),['Epidermis','Dermis','Hypodermis','Hair root','Hair bulb','Sebaceous gland','Arrector pili muscle','Merocrine sweat gland','Sweat gland duct','Pacinian corpuscle',"Meissner's corpuscle"]);
 assert.ok(LAB_CATEGORIES.some(c=>c.id==='integumentary'&&c.title==='Integumentary System'));
 assert.ok(labModelsMessage('u','integumentary').components[0].toJSON().components[0].options.some(o=>o.value===id));
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.custom_id===`study:configurelab:u:${id}`));
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions(id,mode);assert.equal(qs.length,11);
 for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a),`${q.modelName}: ${a}`);else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}
 assert.equal(enabledQuestions(qs,{'lab-skin-model-01':{}}).length,10);assert.equal(enabledQuestions(qs,{}).length,11);
 }
 const qs=labQuestions(id,'typed');assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Pacinian corpuscle'),'lamellated corpuscle'));assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Epidermis'),'dermis'),false);
 assert.match(set.models.find(m=>m.name==='Hypodermis').questions[0].explanation,/not part of the skin proper/);
});
test('source and full-frame pointer cards have valid locations and verified hashes',()=>{
 const hash=p=>createHash('sha256').update(readFileSync(new URL('../study-assets/lab-models/'+p,import.meta.url))).digest('hex');
 assert.equal(hash(data.sourceImageFile),data.sourceImageSha256);assert.deepEqual(data.sourceImageSize,[3840,1980]);
 assert.equal(data.models.filter(m=>m.annotation.kind==='bracket').length,3);
 for(const name of ['Epidermis','Dermis','Hypodermis'])assert.equal(data.models.find(m=>m.name===name).annotation.kind,'bracket');
 assert.equal(new Set(data.models.map(m=>m.expectedImageFile)).size,11);
 for(const m of data.models){assert.equal(hash(m.expectedImageFile),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,...data.sourceImageSize],scale:1});for(const [x,y] of m.annotation.points||[m.annotation.target,m.annotation.tail])assert.ok(x>=0&&x<3840&&y>=0&&y<1980);}
});
