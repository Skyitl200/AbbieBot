import test from 'node:test';
import assert from 'node:assert/strict';
import {LAB_SETS,LAB_CATEGORIES,labQuestions,labModelImage} from '../src/services/study/labModels.js';
import {gradeQuestion} from '../src/services/study/questions.js';
test('six original blood cell models have identification and function questions',()=>{
 assert.ok(LAB_CATEGORIES.some(c=>c.id==='blood'));
 assert.equal(LAB_SETS.find(s=>s.id==='blood-cell-models').models.length,6);
 for(const mode of ['typed','multiple_choice']){const qs=labQuestions('blood-cell-models',mode);assert.equal(qs.length,12);for(const q of qs){assert.ok(labModelImage(q));if(mode==='typed')for(const a of q.answers)assert.ok(gradeQuestion(q,a),`${q.modelName}: ${a}`);else assert.equal(new Set(q.options).size,4);}}
 const qs=labQuestions('blood-cell-models','typed');const q=qs.find(q=>q.modelName==='Neutrophil'&&q.questionKind==='identification');assert.ok(gradeQuestion(q,'nuetrophil'));assert.ok(gradeQuestion(q,'3-5 lobe nucleus'));assert.equal(gradeQuestion(q,'eosinophil'),false);
 for(const name of ['Neutrophil','Monocyte'])assert.ok(gradeQuestion(qs.find(q=>q.modelName===name&&q.questionKind==='function'),'phagocytosis'));
});
test('typed grading across tests accepts minor typos and parenthetical alternatives but rejects incorrect terms and numbers',()=>{
 const q={type:'fill_blank',answers:['releases histamine (and other inflammatory mediators)']};
 for(const a of ['releases histamine','releases histamien','and other inflammatory mediators','releases histamine (and other inflammatory mediators)'])assert.ok(gradeQuestion(q,a),a);
 assert.equal(gradeQuestion(q,'does not release histamine'),false);
 assert.equal(gradeQuestion({type:'fill_blank',answers:['16 cells']},'2 cells'),false);
 assert.equal(gradeQuestion({type:'fill_blank',answers:['ilium'],competingAnswers:['ileum']},'ileum'),false);
});
