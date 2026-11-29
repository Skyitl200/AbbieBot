import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LAB_SETS, labQuestions, labModelImage } from '../src/services/study/labModels.js';
const manifest = JSON.parse(readFileSync(new URL('../study-data/lab-models/spinal-cord-cross-section.json', import.meta.url)));
test('spinal cord set offers 19 structures in both answer modes, without vertebral landmarks', () => {
    const set = LAB_SETS.find(s => s.id === 'spinal-cord-cross-section');
    assert.equal(set.category, 'nervous');
    assert.equal(set.models.length, 19);
    assert.ok(set.models.every(m => !/spinous process|body of the vertebra/i.test(m.name)));
    for (const mode of ['multiple_choice', 'typed']) {
        const questions = labQuestions(set.id, mode);
        assert.equal(questions.length, 19);
        for (const q of questions) {
            assert.ok(labModelImage(q));
            if (mode === 'multiple_choice') {
                assert.equal(q.options[q.correct[0]], q.modelName);
                assert.equal(new Set(q.options).size, 4);
            } else assert.ok(q.answers.length);
        }
    }
});
test('spinal cards retain full native photo framing and verified assets', () => {
    for (const [file, hash] of [[manifest.sourceImageFile, manifest.sourceImageSha256], ...manifest.models.map(m => [m.expectedImageFile, m.imageSha256])]) {
        assert.equal(createHash('sha256').update(readFileSync(new URL('../study-assets/lab-models/' + file, import.meta.url))).digest('hex'), hash);
    }
    for (const model of manifest.models) {
        assert.deepEqual(model.view, { crop: [0, 0, ...manifest.sourceImageSize], scale: 1 });
        assert.ok(model.annotation.target.every((v, i) => v >= 0 && v < manifest.sourceImageSize[i]));
    }
});
