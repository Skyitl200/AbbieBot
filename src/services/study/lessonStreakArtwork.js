import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { EmbedBuilder } from 'discord.js';
import { LESSON_FIRE_EMOJI } from './lessonStreaks.js';

// A seasonal pack can be swapped without changing streak or reward logic.
export const LESSON_STREAK_ARTWORK = {
    theme: 'Christmas edition',
    file: fileURLToPath(new URL('../../assets/lesson-streaks/christmas.gif', import.meta.url)),
    directory: fileURLToPath(new URL('../../assets/lesson-streaks/christmas-days/', import.meta.url)),
    firstDay: 1, lastDay: 90,
};
const cache = new Map();
export async function prepareLessonStreakArtwork(session, artwork = LESSON_STREAK_ARTWORK) {
    const day = session.lessonStreak?.current;
    if (!session.lessonStreak?.credited || session.lessonStreakCelebrationShown || session.lessonStreakArtworkBuffer
        || !Number.isInteger(day) || day < artwork.firstDay || day > artwork.lastDay) return;
    const file = join(artwork.directory, `day-${String(day).padStart(2, '0')}.gif`);
    if (!existsSync(file)) return;
    if (!cache.has(file)) cache.set(file, readFileSync(file));
    session.lessonStreakArtworkBuffer = cache.get(file);
    while (cache.size > 8) cache.delete(cache.keys().next().value);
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
