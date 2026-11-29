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

export const STREAK_ARTWORK_VISIBLE_MS = 10_000;
export function scheduleStreakArtworkRemoval(webhook, messageId, schedule = setTimeout) {
    if (!messageId || !webhook?.fetchMessage || !webhook?.editMessage) return;
    const timer = schedule(async () => {
        try {
            // Read the latest message so accepting a challenge or retrying a save
            // during these ten seconds cannot be overwritten by an old result.
            const message = await webhook.fetchMessage(messageId);
            const embeds = message.embeds.map(embed => embed.toJSON?.() || embed);
            const remaining = embeds.filter(embed => !embed.image?.url?.includes('lesson-streak-celebration.gif'));
            const attachments = [...message.attachments.values()];
            const retained = attachments.filter(file => file.name !== 'lesson-streak-celebration.gif');
            if (remaining.length === embeds.length && retained.length === attachments.length) return;
            await webhook.editMessage(messageId, { embeds: remaining, attachments: retained.map(file => ({ id: file.id })) });
        } catch (error) {
            // Dismissed ephemeral messages and expired tokens need no retry.
            if (![10008, 10015, 50027].includes(Number(error.code))) {
                const { logger } = await import('../../utils/logger.js');
                logger.warn('Streak celebration cleanup failed', { message: error.message });
            }
        }
    }, STREAK_ARTWORK_VISIBLE_MS);
    timer?.unref?.();
}
