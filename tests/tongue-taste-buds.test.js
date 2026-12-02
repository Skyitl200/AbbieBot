import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PNG} from 'pngjs';
import {LAB_SETS,labModelsMessage,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
const data=JSON.parse(readFileSync(new URL('../study-data/lab-models/tongue-taste-buds.json',import.meta.url)));
const names=['Circumvallate papilla','Taste bud','Filiform papilla','Supporting cell','Sensory neuron','Fungiform papilla','Gustatory cells','Sensory nerves','Basal cell (stem cell)','Gustatory hairs'];
test('all ten requested structures appear in the Special Senses menu',()=>{
 const set=LAB_SETS.find(s=>s.id==='tongue-taste-buds');assert.equal(set.category,'special-senses');assert.equal(set.title,'3D Tongue and Taste Buds Model');assert.deepEqual(set.models.map(m=>m.name),names);
 assert.ok(labModelsMessage('u','special-senses').components[0].toJSON().components[0].options.some(o=>o.value==='tongue-taste-buds'));
});
test('every question attaches only its relevant separated model view in both modes',()=>{
 const right=['Circumvallate papilla','Filiform papilla','Fungiform papilla','Sensory nerves'];
 for(const mode of ['typed','multiple_choice']){
  const qs=labQuestions('tongue-taste-buds',mode);assert.equal(qs.length,10);assert.equal(new Set(qs.map(q=>q.id)).size,10);
  for(const q of qs){const m=data.models.find(m=>m.id===q.labModelId),asset=labModelImage(q);assert.ok(asset);const bytes=readFileSync(asset.path);assert.ok(bytes.length<8*1024*1024);assert.equal(createHash('sha256').update(bytes).digest('hex'),m.imageSha256);const image=PNG.sync.read(bytes);
   const papillae=right.includes(m.name);assert.equal(m.sourceView,papillae?'papillae':'taste-bud');assert.deepEqual(m.view.crop,papillae?[390,0,1024,544]:[0,0,390,544]);assert.equal(image.width,papillae?634:390);assert.equal(image.height,544);
   if(mode==='typed'){for(const a of m.questions[0].typedAnswers)assert.ok(gradeQuestion(q,a.toUpperCase()),a);for(const n of names.filter(n=>n!==m.name))assert.equal(gradeQuestion(q,n),false,`${m.name} rejects ${n}`);}
   else{assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct[0]],m.name);assert.ok(gradeQuestion(q,q.correct));}
  }
 }
});
test('cell identities follow manufacturer key and nerve processes are not described as a visible soma',()=>{
 const m=n=>data.models.find(m=>m.name===n);assert.match(m('Supporting cell').questions[0].explanation,/Type I cell/);assert.match(m('Gustatory cells').questions[0].explanation,/Type II/);assert.match(m('Sensory neuron').questions[0].question,/fibers/);
 const qs=labQuestions('tongue-taste-buds','typed');assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Circumvallate papilla'),'circumvalate papilla'));assert.ok(gradeQuestion(qs.find(q=>q.modelName==='Gustatory hairs'),'MICROVILLI'));
});
