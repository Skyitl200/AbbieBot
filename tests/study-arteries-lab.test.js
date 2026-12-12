import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LAB_SETS, LAB_CATEGORIES, labQuestions, labModelImage, labModelsMessage, labModeMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
import { handleStudyInteraction } from '../src/services/study/interface.js';
import { getStudySession } from '../src/services/study/sessions.js';
import { labDetailsMask } from '../src/services/study/labDetails.js';
const id='arteries';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/arteries.json',import.meta.url)));
function interaction(user='u',values=[]){const calls=[];return {guildId:'g',user:{id:user},values,calls,async deferUpdate(){},async deferReply(p){calls.push(['deferReply',p]);},async editReply(p){calls.push(['editReply',p]);},async reply(p){calls.push(['reply',p]);},async followUp(p){calls.push(['followUp',p]);return {id:'question'};}};}
const controls=p=>p.components.flatMap(r=>r.toJSON().components);
test('Blood Vessels offers 45 artery facts and only verified identification markers',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.title,'Arteries');assert.equal(set.category,'blood-vessels');assert.equal(set.models.length,45);assert.equal(set.pendingStructures.length,13);
 assert.ok(LAB_CATEGORIES.some(c=>c.title==='Blood Vessels'));
 assert.ok(labModelsMessage('u','blood-vessels').components[0].toJSON().components[0].options.some(o=>o.value===id));
 for(const mode of ['typed','multiple_choice'])for(const [mask,count] of [[0,32],[1,77],[2,77],[3,122]]){
  const qs=labQuestions(id,mode,mask);assert.equal(qs.length,count);assert.equal(qs.filter(q=>q.questionKind==='origin').length,mask&1?45:0);assert.equal(qs.filter(q=>q.questionKind==='supply').length,mask&2?45:0);
  for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a),`${q.id}: ${a}`);else {assert.equal(new Set(q.options).size,4);assert.ok(gradeQuestion(q,q.correct));}}
 }
 for(const model of data.models.filter(m=>m.verificationStatus==='reference-only'))assert.ok(!model.questions.some(q=>q.questionKind==='identification'));
 const typed=labQuestions(id,'typed',3);assert.equal(gradeQuestion(typed.find(q=>q.modelName==='Right subclavian artery'&&q.questionKind==='identification'),'left subclavian artery'),false);
});
test('origins and supplies are separate owner-only setup switches preserved through question picker',async()=>{
 const initial=labModeMessage('u',id);assert.ok(controls(initial).some(c=>c.label==='Origins: OFF'));assert.ok(controls(initial).some(c=>c.label==='Supplies: OFF'));
 const first=interaction();await handleStudyInteraction(first,{},['labdetails','u',id,'1']);const on=first.calls.at(-1)[1];assert.ok(controls(on).some(c=>c.label==='Origins: ON'));assert.ok(controls(on).some(c=>c.label==='Supplies: OFF'));
 const second=interaction('other');await handleStudyInteraction(second,{},['labdetails','u',id,'3']);assert.match(second.calls[0][1].content,/another student/);
 assert.ok(controls(labModeMessage('other',id)).some(c=>c.label==='Origins: OFF'));
 const both=labModeMessage('u',id,3);assert.equal(controls(both)[0].custom_id,'study:labmode:u:arteries:3');
 const open=interaction();await handleStudyInteraction(open,{},['configurelab','u',id,'3']);const token=controls(open.calls.at(-1)[1])[0].custom_id.split(':')[3];
 const back=interaction();await handleStudyInteraction(back,{},['configreturn','u',token]);assert.equal(controls(back.calls.at(-1)[1])[0].custom_id,'study:labmode:u:arteries:3');
 for(const mask of [0,1,2,3])for(const mode of ['typed','multiple_choice']){
  const start=interaction('u',[mode]);await handleStudyInteraction(start,{},['labmode','u',id,String(mask)]);const published=start.calls.find(c=>c[0]==='followUp')[1];const token=controls(published)[0].custom_id.split(':')[3];const session=getStudySession('g','u',token);assert.equal(session.questions.length,mask===3?122:mask?77:32);
 }
 for(const invalid of ['-1','4','01','NaN'])assert.throws(()=>labDetailsMask(invalid));
});
test('artery cards retain full original photos and verified hashes',()=>{
 for(const m of data.models){const bytes=readFileSync(new URL('../study-assets/lab-models/'+m.expectedImageFile,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,...m.sourceImageSize],scale:1});if(m.annotation)for(const [x,y] of [m.annotation.target,m.annotation.tail])assert.ok(x>=0&&x<m.sourceImageSize[0]&&y>=0&&y<m.sourceImageSize[1]);}
});
