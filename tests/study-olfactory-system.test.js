import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { LAB_SETS, labQuestions, labModelImage, labModelsMessage } from '../src/services/study/labModels.js';
import { gradeQuestion } from '../src/services/study/questions.js';
const manifest = JSON.parse(readFileSync(new URL('../study-data/lab-models/olfactory-system.json', import.meta.url)));
test('olfactory set offers all five supplied terms under Special Senses in both answer modes', () => {
    const set = LAB_SETS.find(s => s.id === 'olfactory-system');
    assert.equal(set.title, '3D Olfactory System Model'); assert.equal(set.category, 'special-senses');
    assert.deepEqual(set.models.map(m => m.name), ['Olfactory tract', 'Olfactory bulb', 'Olfactory nerves', 'Olfactory hairs', 'Nostril']);
    const menu = labModelsMessage('student', 'special-senses');
    assert.ok(menu.components[0].toJSON().components[0].options.some(o => o.value === set.id));
    for (const mode of ['multiple_choice', 'typed']) {
        const questions = labQuestions(set.id, mode); assert.equal(questions.length, 5);
        for (const q of questions) {
            assert.ok(labModelImage(q));
            if (mode === 'typed') { assert.ok(q.answers.every(a => gradeQuestion(q, a))); }
            else { assert.equal(q.options[q.correct[0]], q.modelName); assert.equal(new Set(q.options).size, 4); assert.ok(gradeQuestion(q, q.correct)); }
        }
    }
    const typed = labQuestions(set.id, 'typed');
    assert.ok(gradeQuestion(typed.find(q => q.modelName === 'Nostril'), 'external naris'));
    assert.ok(gradeQuestion(typed.find(q => q.modelName === 'Olfactory hairs'), 'olfactory cilia'));
    assert.equal(gradeQuestion(typed.find(q => q.modelName === 'Olfactory bulb'), 'olfactory tract'), false);
});
test('olfactory cards preserve the complete uploaded photo and verified pointers/assets', () => {
    const assets = new URL('../study-assets/lab-models/', import.meta.url);
    assert.equal(createHash('sha256').update(readFileSync(new URL(manifest.sourceImageFile, assets))).digest('hex'), manifest.sourceImageSha256);
    for (const m of manifest.models) {
        assert.equal(createHash('sha256').update(readFileSync(new URL(m.expectedImageFile, assets))).digest('hex'), m.imageSha256);
        assert.deepEqual(m.view, { crop: [0, 0, ...manifest.sourceImageSize], scale: 1 });
        assert.equal(m.annotation.color, '#00ffff');
    }
    execFileSync('python', ['-c', `import json
from pathlib import Path
from PIL import Image
r=Path.cwd(); d=json.loads((r/'study-data/lab-models/olfactory-system.json').read_text())
for m in d['models']:
 im=Image.open(r/'study-assets/lab-models'/m['expectedImageFile'])
 assert im.size==tuple(d['sourceImageSize'])
 x,y=m['annotation']['target']; assert 0<=x<im.width and 0<=y<im.height
`], { cwd: new URL('..', import.meta.url) });
});
