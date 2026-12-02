import test from 'node:test';
import assert from 'node:assert/strict';
import { configureMuscleFunctions, activeMuscleFunctions, gradeMuscleAnswer, muscleFunctionPanel, setMuscleFunctionPreference, getMuscleFunctionPreferences, getMuscleFunctionMode, setMuscleFunctionMode } from '../src/services/study/muscleFunctions.js';
import { gradeQuestion, answerText } from '../src/services/study/questions.js';
import { createStudySession } from '../src/services/study/sessions.js';
import { questionMessage, handleStudyInteraction, resultMessage } from '../src/services/study/interface.js';
const functions = [
    { id: 'elevate', label: 'Elevates the scapula', accepted: ['elevates scapula', 'elevates the scapula', 'scapular elevation'] },
    { id: 'retract', label: 'Retracts the scapula', accepted: ['retracts scapula', 'retracts the scapula', 'scapular retraction'] },
    { id: 'depress', label: 'Depresses the scapula', accepted: ['depresses scapula', 'depresses the scapula', 'scapular depression'] },
    { id: 'rotate', label: 'Upwardly rotates the scapula', accepted: ['upwardly rotates scapula', 'upwardly rotates the scapula', 'upward rotation of scapula'] },
];
const raw = { id: 'paired-trap', labModelId: 'paired-trap', modelName: 'Trapezius', type: 'fill_blank', difficulty: 'easy', question: 'Identify the marked muscle and its enabled functions.',
    answers: ['trapezius'], options: ['Trapezius', 'Masseter', 'Temporalis', 'Buccinator'], correct: [0], requiresModelImage: true,
    explanation: 'Trapezius acts on the scapula.', pairedMuscle: { names: ['Trapezius', 'trapezius muscle'], competingNames: ['temporalis'], functions,
        distractors: ['Flexes the knee', 'Closes the eyelids', 'Plantar flexes the ankle'] } };
const q = configureMuscleFunctions(raw);
const all = 'elevates scapula; retracts scapula; depresses scapula; upwardly rotates scapula';
test('all four functions are required by default; either incorrect part fails independently', () => {
    assert.equal(activeMuscleFunctions(q).length, 4);
    assert.equal(gradeQuestion(q, { muscle: 'trapezius', functions: all }), true);
    assert.deepEqual(gradeMuscleAnswer(q, { muscle: 'masseter', functions: all }), { muscle: false, functions: true });
    assert.deepEqual(gradeMuscleAnswer(q, { muscle: 'trapezius', functions: 'scapular elevation' }), { muscle: true, functions: false });
    assert.equal(gradeQuestion(q, { muscle: 'trapezius', functions: all + '; knee flexion' }), false);
});
test('turning three off permits one function and does not mutate the all-on question', () => {
    const focused = configureMuscleFunctions(q, ['retract', 'depress', 'rotate']);
    assert.equal(activeMuscleFunctions(focused).length, 1);
    assert.equal(gradeQuestion(focused, { muscle: 'trapezius', functions: 'scapular elevation' }), true);
    assert.equal(gradeQuestion(focused, { muscle: 'trapezius', functions: 'scapular depression' }), false);
    assert.equal(gradeQuestion(focused, { muscle: 'trapezius', functions: all }), false);
    assert.equal(activeMuscleFunctions(q).length, 4);
    assert.equal(activeMuscleFunctions(configureMuscleFunctions(q, functions.map(f => f.id))).length, 0);
    assert.equal(answerText(focused), 'Trapezius — Elevates the scapula');
});
test('two-question multiple choice requires a name and the entire enabled function set', () => {
    const mc = { ...q, type: 'multiple_choice' };
    assert.equal(gradeQuestion(mc, { muscle: 'Trapezius', functionIds: functions.map(f => f.id) }), true);
    assert.equal(gradeQuestion(mc, { muscle: 'Trapezius', functionIds: ['elevate'] }), false);
    assert.equal(gradeQuestion(mc, { muscle: 'Trapezius', functionIds: ['elevate', 'elevate', 'depress', 'rotate'] }), false);
    const s = createStudySession('g', 'u', [mc], 'lab_muscular');
    const payload = questionMessage(s);
    assert.equal(payload.components.length, 4);
    assert.match(payload.embeds[0].toJSON().description, /1\. What is this muscle/);
    assert.match(payload.embeds[0].toJSON().description, /2\. What are its functions/);
    assert.ok(payload.components[2].toJSON().components[0].disabled);
    assert.equal(payload.components.at(-1).toJSON().components.at(-1).label, 'Choose functions');
});
test('typed mode opens two separate required answer boxes', async () => {
    const s = createStudySession('g', 'u', [q], 'lab_muscular'); let modal;
    await handleStudyInteraction({ guildId: 'g', user: { id: 'u' }, async showModal(m) { modal = m.toJSON(); } }, {}, ['blank', 'u', s.id, '0', '0']);
    assert.equal(modal.components.length, 2);
    assert.equal(modal.components[0].components[0].custom_id, 'muscle');
    assert.equal(modal.components[1].components[0].custom_id, 'functions');
    assert.match(modal.components[1].components[0].label, /4 required/);
    const panel = muscleFunctionPanel(s, q, ['retract', 'depress', 'rotate']);
    assert.match(panel.embeds[0].toJSON().description, /1 of 4 functions ON/);
});
test('typed submission shows separate name/function feedback and cannot score only one correct box', async () => {
    const s = createStudySession(null, 'u', [q], 'lab_muscular'); const calls = [];
    await handleStudyInteraction({ guildId: null, user: { id: 'u' }, fields: { getTextInputValue: id => id === 'muscle' ? 'trapezius' : 'scapular elevation' },
        async deferUpdate() {}, async editReply(p) { calls.push(p); }, async reply(p) { calls.push(p); } }, {}, ['typed', 'u', s.id, '0', '0']);
    assert.equal(s.score, 0); assert.equal(s.answered, true);
    const fields = resultMessage(s, false).embeds[0].toJSON().fields;
    assert.match(fields.find(f => f.name === 'Muscle name').value, /Correct/);
    assert.match(fields.find(f => f.name === 'Functions').value, /missing/);
});
test('function preference transaction permits turning off the final active action', async () => {
    const events = [];
    const connection = { async query(sql) { events.push(sql); return sql.startsWith('SELECT value') ? { rows: [{ value: { off: ['retract', 'depress', 'rotate'] } }] } : { rows: [] }; }, release() {} };
    const client = { db: { pool: { query() {}, async connect() { return connection; } } } };
    const off = await setMuscleFunctionPreference(client, { guildId: 'g', userId: 'u' }, q, 'elevate', false);
    assert.deepEqual(new Set(off), new Set(functions.map(f => f.id)));
    assert.ok(events.includes('COMMIT'));
    assert.equal(events.some(sql => sql.startsWith('INSERT')), true);
});

test('multiple-choice selections stay private and score only after both answers are submitted', async () => {
    const s = createStudySession('g', 'u', [{ ...q, type: 'multiple_choice' }], 'lab_muscular');
    s.publicQuestionId = 'public'; const calls = [], edits = [];
    const interaction = { guildId: 'g', user: { id: 'u' },
        async deferReply(p) { calls.push(['deferReply', p]); }, async deferUpdate() {},
        async editReply(p) { calls.push(['editReply', p]); return { id: 'private' }; },
        async followUp(p) { calls.push(['followUp', p]); return { id: 'feedback' }; }, async reply(p) { calls.push(['reply', p]); },
        webhook: { async editMessage(id, p) { edits.push([id, p]); } } };
    await handleStudyInteraction(interaction, {}, ['musclenamechoice', 'u', s.id, '0', '0', '0']);
    assert.equal(calls[0][1].flags, 64);
    assert.deepEqual(edits[0], ['public', { components: [] }]);
    assert.equal(s.score, 0); assert.equal(s.answered, false);
    await handleStudyInteraction(interaction, {}, ['muscleactionchoice', 'u', s.id, '0', String(s.revision), '0']);
    assert.equal(s.score, 0);
    await handleStudyInteraction(interaction, {}, ['musclesubmit', 'u', s.id, '0', String(s.revision)]);
    assert.equal(s.score, 1); assert.equal(s.answered, true);
    assert.deepEqual(s.muscleFeedback, { muscle: true, functions: true });
    assert.equal(calls.find(c => c[0] === 'followUp')[1].flags, 64);
});
test('head/neck content preserves requested functions and holds targets awaiting confirmation; antagonists do not grade as typos', async () => {
    const { readFileSync } = await import('node:fs');
    const content = JSON.parse(readFileSync(new URL('../study-data/lab-models/head-neck-muscles.json', import.meta.url)));
    assert.equal(content.models.length, 15);
    assert.equal(content.models.reduce((sum, m) => sum + m.questions[0].pairedMuscle.functions.length, 0), 20);
    assert.equal(content.models.filter(m => m.verificationStatus === 'ready').length, 13);
    assert.deepEqual(content.models.filter(m => m.verificationStatus === 'pending').map(m => m.name), ['Levator labii superioris', 'Buccinator']);
    const temporalis = content.models.find(m => m.name === 'Temporalis');
    const question = configureMuscleFunctions({ ...temporalis.questions[0], labModelId: temporalis.id, modelName: temporalis.name, type: 'fill_blank' }, ['elevate-jaw']);
    assert.equal(gradeQuestion(question, { muscle: 'temporalis', functions: 'protracts mandible' }), false);
    assert.equal(gradeQuestion(question, { muscle: 'temporalis', functions: 'retracts mandible' }), true);
});

test('verified head/neck set loads both paired answer modes and native-size verified photo assets', async () => {
    const { LAB_SETS, labQuestions, labModelImage } = await import('../src/services/study/labModels.js');
    const { readFileSync } = await import('node:fs');
    const { createHash } = await import('node:crypto');
    const { execFileSync } = await import('node:child_process');
    const set = LAB_SETS.find(s => s.id === 'head-neck-muscles');
    assert.equal(set.category, 'muscular'); assert.equal(set.models.length, 13);
    assert.deepEqual(set.pendingStructures, ['Levator labii superioris', 'Buccinator']);
    for (const mode of ['multiple_choice', 'typed']) {
        const questions = labQuestions(set.id, mode); assert.equal(questions.length, 13);
        for (const q of questions) {
            assert.ok(labModelImage(q)); assert.ok(q.pairedMuscle);
            const answer = { muscle: q.pairedMuscle.names[0], functions: activeMuscleFunctions(q).map(f => f.accepted[0]).join('; ') };
            assert.equal(gradeQuestion(q, answer), true, q.modelName);
            assert.equal(q.type, mode === 'typed' ? 'fill_blank' : 'multiple_choice');
        }
    }
    assert.deepEqual(set.models.find(m => m.name === 'Zygomaticus major').annotation.target, [908, 1036]);
    for (const model of set.models) {
        assert.equal(model.annotation.color, '#00ffff');
        assert.equal(model.annotation.outline, '#051b26');
        assert.deepEqual(model.view, { crop: [0, 0, ...model.sourceImageSize], scale: 1 });
        const buffer = readFileSync(new URL('../study-assets/lab-models/' + model.expectedImageFile, import.meta.url));
        assert.equal(createHash('sha256').update(buffer).digest('hex'), model.imageSha256);
        const source = readFileSync(new URL('../study-assets/lab-models/' + model.sourceImageFile, import.meta.url));
        assert.equal(createHash('sha256').update(source).digest('hex'), model.sourceImageSha256);
    }
    execFileSync('python', ['-c', `import json
from PIL import Image
from pathlib import Path
r=Path.cwd(); d=json.loads((r/'study-data/lab-models/head-neck-muscles.json').read_text())
for m in d['models']:
 if m['verificationStatus']!='ready':continue
 image=Image.open(r/'study-assets/lab-models'/m['expectedImageFile'])
 original=Image.open(r/'study-assets/lab-models'/m['sourceImageFile'])
 assert image.size==original.size==tuple(m['sourceImageSize'])
 x,y=m['annotation']['target']; assert 0<=x<image.width and 0<=y<image.height
`], { cwd: new URL('..', import.meta.url) });
});

test('identification-only grades the name without demanding any function answer', async () => {
    const only = configureMuscleFunctions(q, functions.map(f => f.id));
    assert.equal(gradeQuestion(only, { muscle: 'trapezius' }), true);
    assert.equal(gradeQuestion(only, { muscle: 'masseter' }), false);
    assert.equal(answerText(only), 'Trapezius');
    const s = createStudySession('g', 'u', [only], 'lab_muscular'); let modal;
    await handleStudyInteraction({ guildId: 'g', user: { id: 'u' }, async showModal(m) { modal = m.toJSON(); } }, {}, ['blank', 'u', s.id, '0', '0']);
    assert.equal(modal.components.length, 1);
    assert.equal(modal.components[0].components[0].custom_id, 'muscle');
    assert.equal(questionMessage(s).embeds[0].toJSON().fields.length, 1);
});
test('names-only multiple choice can submit just the name and hides function choices', async () => {
    const only = configureMuscleFunctions({ ...q, type: 'multiple_choice' }, functions.map(f => f.id));
    const s = createStudySession(null, 'u', [only], 'lab_muscular');
    s.muscleNameChoice = 0;
    const payload = questionMessage(s);
    assert.equal(payload.components.length, 3);
    assert.equal(payload.components[1].toJSON().components[0].disabled, false);
    assert.equal(payload.embeds[0].toJSON().description.includes('**2.'), false);
    await handleStudyInteraction({ guildId: null, user: { id: 'u' }, async deferUpdate() {}, async editReply() {}, async reply() {} }, {}, ['musclesubmit', 'u', s.id, '0', '0']);
    assert.equal(s.score, 1);
    assert.match(resultMessage(s, true).embeds[0].toJSON().fields.find(f => f.name === 'Functions').value, /Not required/);
});
test('saved names-only mode is isolated per student/server and restores personal function choices', async () => {
    const rows = new Map([['muscle-functions:g:alice:paired-trap', { off: ['retract', 'depress', 'rotate'] }]]);
    const client = { db: { pool: { async query(sql, args) {
        if (sql.startsWith('SELECT')) return { rows: rows.has(args[0]) ? [{ value: rows.get(args[0]) }] : [] };
        rows.set(args[0], JSON.parse(args[1])); return { rows: [] };
    } } } };
    await setMuscleFunctionMode(client, 'g', 'alice', false);
    assert.equal(await getMuscleFunctionMode(client, 'g', 'alice'), false);
    assert.equal(await getMuscleFunctionMode(client, 'g', 'bob'), true);
    assert.equal(await getMuscleFunctionMode(client, 'other-guild', 'alice'), true);
    assert.equal((await getMuscleFunctionPreferences(client, 'g', 'alice', q)).length, 4);
    assert.deepEqual(await getMuscleFunctionPreferences(client, 'g', 'bob', q), []);
    await setMuscleFunctionMode(client, 'g', 'alice', true);
    assert.deepEqual(await getMuscleFunctionPreferences(client, 'g', 'alice', q), ['retract', 'depress', 'rotate']);
    const panel = muscleFunctionPanel({ id: 's', userId: 'alice', index: 0, revision: 0 }, q, functions.map(f => f.id), false);
    assert.ok(panel.components[0].toJSON().components.every(b => b.disabled));
    assert.match(panel.components[1].toJSON().components[0].label, /Include functions/);
});

test('a saved names-only mode applies when the next muscle question is published', async () => {
    const s = createStudySession('g', 'alice', [{ ...q, type: 'multiple_choice' }, { ...q, type: 'multiple_choice' }], 'lab_muscular');
    s.answered = true;
    const client = { db: { pool: { async query(sql, args) {
        return { rows: args[0] === 'muscle-functions-mode:g:alice' ? [{ value: { includeFunctions: false } }] : [] };
    } } } };
    let posted;
    await handleStudyInteraction({ guildId: 'g', user: { id: 'alice' }, async deferUpdate() {}, async editReply() {},
        async followUp(payload) { posted = payload; return { id: 'public-next' }; }, async reply() {} }, client, ['next', 'alice', s.id, '0', '0']);
    assert.equal(s.index, 1);
    assert.equal(activeMuscleFunctions(s.questions[1]).length, 0);
    assert.equal(s.functionDisplayOrder.length, 0);
    assert.match(posted.embeds[0].toJSON().description, /Identification-only/);
});
