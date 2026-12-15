import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LAB_SETS, labQuestions, labModelImage, labModelsMessage, labModeMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
import { handleStudyInteraction } from '../src/services/study/interface.js';
import { getStudySession } from '../src/services/study/sessions.js';
const id='veins';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/veins.json',import.meta.url)));
const controls=p=>p.components.flatMap(r=>r.toJSON().components);
function interaction(user='u',values=[]){const calls=[];return {guildId:'g',user:{id:user},values,calls,async deferUpdate(){},async deferReply(p){calls.push(['deferReply',p]);},async editReply(p){calls.push(['editReply',p]);},async reply(p){calls.push(['reply',p]);},async followUp(p){calls.push(['followUp',p]);return {id:'question'};}};}
test('Veins offers all 42 drainage entries and only distinct visible identification targets',()=>{
 const set=LAB_SETS.find(s=>s.id===id);assert.equal(set.category,'blood-vessels');assert.equal(set.title,'Veins');assert.equal(set.models.length,42);assert.equal(set.pendingStructures.length,19);
 const menu=labModelsMessage('u','blood-vessels').components[0].toJSON().components[0].options;
 assert.ok(menu.some(o=>o.value==='veins'&&o.description.includes('42 veins')));assert.ok(menu.some(o=>o.value==='arteries'&&o.description.includes('arteries')));
 for(const mode of ['typed','multiple_choice'])for(const [mask,count] of [[0,23],[1,65],[2,65],[3,107]]){
  const qs=labQuestions(id,mode,mask);assert.equal(qs.length,count);assert.equal(qs.filter(q=>q.questionKind==='drains').length,mask&1?42:0);assert.equal(qs.filter(q=>q.questionKind==='empties').length,mask&2?42:0);
  for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a),`${q.id}: ${a}`);else{assert.equal(new Set(q.options).size,4);assert.ok(gradeQuestion(q,q.correct));}}
 }
 for(const model of data.models.filter(m=>m.verificationStatus==='reference-only'))assert.ok(!model.questions.some(q=>q.questionKind==='identification'));
 const qs=labQuestions(id,'typed',3);const out=name=>qs.find(q=>q.modelName===name&&q.questionKind==='empties');
 assert.ok(gradeQuestion(out('Internal jugular vein'),'brachiocephalic vein'));assert.equal(gradeQuestion(out('Internal jugular vein'),'subclavian vein'),false);
 assert.ok(gradeQuestion(out('Hepatic portal vein'),'liver sinusoids'));assert.equal(gradeQuestion(out('Hepatic portal vein'),'inferior vena cava'),false);
});
test('drains and empties controls are independent, owner-only and preserved before each quiz',async()=>{
 const initial=labModeMessage('u',id);assert.ok(controls(initial).some(c=>c.label==='Drains: OFF'));assert.ok(controls(initial).some(c=>c.label==='Empties into: OFF'));
 const first=interaction();await handleStudyInteraction(first,{},['labdetails','u',id,'1']);const p=first.calls.at(-1)[1];assert.ok(controls(p).some(c=>c.label==='Drains: ON'));assert.ok(controls(p).some(c=>c.label==='Empties into: OFF'));
 const foreign=interaction('other');await handleStudyInteraction(foreign,{},['labdetails','u',id,'3']);assert.match(foreign.calls[0][1].content,/another student/);
 assert.ok(controls(labModeMessage('other',id)).some(c=>c.label==='Drains: OFF'));
 const open=interaction();await handleStudyInteraction(open,{},['configurelab','u',id,'3']);const token=controls(open.calls.at(-1)[1])[0].custom_id.split(':')[3];
 const back=interaction();await handleStudyInteraction(back,{},['configreturn','u',token]);assert.equal(controls(back.calls.at(-1)[1])[0].custom_id,'study:labmode:u:veins:3');
 for(const mask of [0,1,2,3])for(const mode of ['typed','multiple_choice']){
  const start=interaction('u',[mode]);await handleStudyInteraction(start,{},['labmode','u',id,String(mask)]);const payload=start.calls.find(c=>c[0]==='followUp')[1];const session=getStudySession('g','u',controls(payload)[0].custom_id.split(':')[3]);assert.equal(session.questions.length,mask===3?107:mask?65:23);
 }
 assert.ok(controls(labModeMessage('u','arteries')).some(c=>c.label==='Origins: OFF'));
});
test('all vein cards retain full native photo framing and verified image hashes',()=>{
 for(const m of data.models){const bytes=readFileSync(new URL('../study-assets/lab-models/'+m.expectedImageFile,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);assert.deepEqual(m.view,{crop:[0,0,...m.sourceImageSize],scale:1});if(m.annotation)for(const [x,y] of [m.annotation.target,m.annotation.tail])assert.ok(x>=0&&x<m.sourceImageSize[0]&&y>=0&&y<m.sourceImageSize[1]);}
});
