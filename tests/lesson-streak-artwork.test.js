import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { parseGIF } from 'gifuct-js';
import { addLessonStreakArtwork, prepareLessonStreakArtwork, LESSON_STREAK_ARTWORK, scheduleStreakArtworkRemoval } from '../src/services/study/lessonStreakArtwork.js';

test('animated Christmas art preserves frames, timing and full dimensions; day counts differ', async () => {
    const original = parseGIF(readFileSync(LESSON_STREAK_ARTWORK.file));
    const one = { lessonStreak: { credited: true, current: 1 } };
    const fifty = { lessonStreak: { credited: true, current: 50 } };
    await prepareLessonStreakArtwork(one);
    await prepareLessonStreakArtwork(fifty);
    assert.ok(one.lessonStreakArtworkBuffer); assert.ok(fifty.lessonStreakArtworkBuffer);
    assert.ok(fifty.lessonStreakArtworkBuffer.length < 8 * 1024 * 1024, 'Fits Discord upload limits');
    assert.notDeepEqual(one.lessonStreakArtworkBuffer, fifty.lessonStreakArtworkBuffer);
    const rendered = parseGIF(fifty.lessonStreakArtworkBuffer);
    assert.equal(rendered.lsd.width, original.lsd.width); assert.equal(rendered.lsd.height, original.lsd.height);
    const sourceFrames = original.frames.filter(f => f.image), frames = rendered.frames.filter(f => f.image);
    assert.equal(frames.length, sourceFrames.length);
    assert.deepEqual(frames.map(f => f.gce.delay), sourceFrames.map(f => f.gce.delay));
    const existing = { embeds: [{ title: 'Quiz result' }], files: [{ name: 'anatomy.png' }] };
    const result = addLessonStreakArtwork(existing, fifty);
    assert.equal(result.embeds.length, 2); assert.equal(result.files.length, 2);
    assert.equal(result.files[0].name, 'anatomy.png');
    assert.match(result.embeds[1].toJSON().image.url, /\.gif$/);
    assert.match(result.embeds[1].toJSON().title, /50-day/);
    fifty.lessonStreakCelebrationShown = true;
    assert.equal(addLessonStreakArtwork(existing, fifty), existing);
    assert.equal(addLessonStreakArtwork(existing, { lessonStreak: { credited: false } }), existing);
});

test('Christmas pack includes 90 distinct numbered animations within Discord limits', () => {
    const manifest = JSON.parse(readFileSync(join(LESSON_STREAK_ARTWORK.directory, 'manifest.json')));
    assert.deepEqual(manifest.versions.map(v => v.day), Array.from({ length: 90 }, (_, i) => i + 1));
    const hashes = new Set();
    for (const version of manifest.versions) {
        assert.equal(version.file, `day-${String(version.day).padStart(2, '0')}.gif`);
        const bytes = readFileSync(join(LESSON_STREAK_ARTWORK.directory, version.file));
        assert.equal(bytes.length, version.bytes);
        assert.ok(bytes.length < 8 * 1024 * 1024);
        const hash = createHash('sha256').update(bytes).digest('hex');
        assert.equal(hash, version.sha256); hashes.add(hash);
        const gif = parseGIF(bytes);
        assert.equal(gif.frames.filter(f => f.image).length, 108);
        assert.equal(gif.lsd.width, 720); assert.equal(gif.lsd.height, 432);
    }
    assert.equal(hashes.size, 90);
});
test('the count is absent before the burst and appears only in the badge reveal', async () => {
    const { drawLessonStreakNumber } = await import('../src/services/study/lessonStreakImage.js');
    const blank = { width: 720, height: 432, data: new Uint8ClampedArray(720 * 432 * 4).fill(20) };
    const before = { ...blank, data: blank.data.slice() };
    drawLessonStreakNumber(before, 50, 36);
    assert.deepEqual(before.data, blank.data);
    const after = { ...blank, data: blank.data.slice() };
    drawLessonStreakNumber(after, 50, 75);
    assert.notDeepEqual(after.data, blank.data);
    assert.deepEqual(after.data.subarray(0, 720 * 4 * 100), blank.data.subarray(0, 720 * 4 * 100));
});
test('days outside the holiday pack receive no wrong-day substitute', async () => {
    const session = { lessonStreak: { credited: true, current: 91 } };
    await prepareLessonStreakArtwork(session);
    assert.equal(session.lessonStreakArtworkBuffer, undefined);
});

test('after ten seconds cleanup removes only artwork and retains the latest result and attachments', async () => {
    let callback, delay, patch;
    const latest = { embeds: [{ title: 'Updated reward and challenge progress' }, { image: { url: 'https://cdn.discordapp.com/attachments/123/lesson-streak-celebration.gif?token=abc' } }],
        attachments: new Map([['quiz', { id: 'quiz', name: 'anatomy.png' }], ['art', { id: 'art', name: 'lesson-streak-celebration.gif' }]]) };
    scheduleStreakArtworkRemoval({ async fetchMessage(id) { assert.equal(id, 'private-result'); return latest; },
        async editMessage(id, value) { patch = value; } }, 'private-result', (fn, ms) => { callback = fn; delay = ms; return { unref() {} }; });
    assert.equal(delay, 10000); assert.equal(patch, undefined);
    await callback();
    assert.deepEqual(patch.embeds, [{ title: 'Updated reward and challenge progress' }]);
    assert.deepEqual(patch.attachments, [{ id: 'quiz' }]);
    assert.equal(patch.components, undefined);
});
