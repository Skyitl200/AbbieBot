import { existsSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { logger } from '../../utils/logger.js';
import { fileURLToPath } from 'node:url';
import { EmbedBuilder } from 'discord.js';
import { LESSON_FIRE_EMOJI } from './lessonStreaks.js';

// Replace this asset after the holidays; keep seasonal artwork out of quiz images.
export const LESSON_STREAK_ARTWORK = {
    theme: 'Christmas edition',
    file: fileURLToPath(new URL('../../assets/lesson-streaks/christmas.gif', import.meta.url)),
};
const cache = new Map();
let renderQueue = Promise.resolve();
function renderArtwork(file, days) {
    const key = `${file}:${days}`;
    if (cache.has(key)) return cache.get(key);
    const task = renderQueue.catch(() => {}).then(() => new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./lessonStreakArtworkWorker.js', import.meta.url), { workerData: { file, days } });
        const timeout = setTimeout(() => { worker.terminate(); reject(new Error('Streak image render timed out')); }, 120000);
        worker.once('message', result => { clearTimeout(timeout); resolve(Buffer.from(result)); });
        worker.once('error', error => { clearTimeout(timeout); reject(error); });
        worker.once('exit', code => { clearTimeout(timeout); if (code) reject(new Error(`Streak image worker exited ${code}`)); });
    }));
    renderQueue = task;
    cache.set(key, task);
    task.catch(() => cache.delete(key));
    while (cache.size > 8) cache.delete(cache.keys().next().value);
    return task;
}
export async function prepareLessonStreakArtwork(session, artwork = LESSON_STREAK_ARTWORK) {
    if (!session.lessonStreak?.credited || session.lessonStreakCelebrationShown || session.lessonStreakArtworkBuffer || !existsSync(artwork.file)) return;
    try { session.lessonStreakArtworkBuffer = await renderArtwork(artwork.file, session.lessonStreak.current); }
    catch (error) { logger.warn('Lesson streak artwork unavailable', { message: error.message }); }
}
export function addLessonStreakArtwork(payload, session, artwork = LESSON_STREAK_ARTWORK) {
    if (!session.lessonStreak?.credited || session.lessonStreakCelebrationShown || !session.lessonStreakArtworkBuffer) return payload;
    const filename = 'lesson-streak-celebration.gif';
    return { ...payload,
        embeds: [...(payload.embeds || []), new EmbedBuilder()
            .setTitle(`${LESSON_FIRE_EMOJI} ${session.lessonStreak.current}-day lesson streak!`)
            .setFooter({ text: artwork.theme })
            .setImage(`attachment://${filename}`)],
        files: [...(payload.files || []), { attachment: session.lessonStreakArtworkBuffer, name: filename }],
    };
}
