import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LAB_SETS,labQuestions,labModelImage,labModeMessage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const id='vein-artery-structure';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/vein-artery-structure.json',import.meta.url)));
test('eight vessel-wall structures work in both modes with personal question selection',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.category,'blood-vessels');assert.equal(set.models.length,8);
 assert.deepEqual(set.models.map(m=>m.name),['Tunica intima','Tunica media','Valve','Tunica externa','Internal elastic membrane','Basement membrane','Smooth muscle','External elastic membrane']);
 assert.ok(labModeMessage('u',id).components.flatMap(r=>r.toJSON().components).some(b=>b.custom_id===`study:configurelab:u:${id}`));
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions(id,mode);assert.equal(qs.length,8);for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed'){for(const a of q.answers)assert.ok(gradeQuestion(q,a),a);}else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],q.modelName);}}}
 const qs=labQuestions(id,'typed');assert.equal(gradeQuestion(qs.find(q=>q.modelName==='Internal elastic membrane'),'external elastic membrane'),false);
});
test('all cards preserve native framing and have verified assets and distinct targets',()=>{
 const hash=p=>createHash('sha256').update(readFileSync(new URL('../study-assets/lab-models/'+p,import.meta.url))).digest('hex');assert.equal(hash(data.sourceImageFile),data.sourceImageSha256);assert.deepEqual(data.sourceImageSize,[2475,2160]);
 assert.equal(new Set(data.models.map(m=>m.annotation.target.join(','))).size,8);
 for(const m of data.models){assert.equal(hash(m.expectedImageFile),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,2475,2160],scale:1});for(const [x,y] of [m.annotation.target,m.annotation.tail])assert.ok(x>=0&&x<2475&&y>=0&&y<2160);}
});
