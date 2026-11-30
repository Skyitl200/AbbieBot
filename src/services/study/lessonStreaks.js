import { STUDY_AWARD_SQL } from './rewards.js';
import { DEFAULT_ECONOMY_DATA } from '../../utils/constants.js';
import pgConfig from '../../config/database/postgres.js';
import { MERIT_REDEMPTION_DEBIT_SQL, REWARD_SHOP_CHANNEL_ID } from '../../utils/meritRewards.js';
import { logger } from '../../utils/logger.js';
export const LESSON_FIRE_EMOJI = '<a:fire:1576637392238936166>';
export const LESSON_DAY_MS = 24 * 60 * 60 * 1000;
export const STREAK_FREEZE_COST = 5_000;
const STREAK_RECOVERY_MS = 2 * LESSON_DAY_MS;
const freezePrice = STREAK_FREEZE_COST.toLocaleString('en-US');
export const LESSON_WARNING_MS = 2 * 60 * 60 * 1000;
export const LESSON_CHALLENGES = [{ days: 25, bonus: 1000 }, { days: 50, bonus: 2500 }];
const prefix = 'lesson-streak:';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
export const lessonDay = at => dayFormat.format(new Date(at));
export function qualifiesForLessonStreak(session) {
    const answered = session.answeredQuestions?.size || 0;
    if (session.classId?.endsWith('_lab')) return Boolean(session.fullLabSet && answered === session.questions.length);
    return Boolean(['ap_lecture', 'micro_lecture', 'chem_lecture', 'nursing', 'teas'].includes(session.classId) && answered >= 25);
}
export function advanceLessonStreak(stored, receipt, now) {
    const previous = stored || { current: 0, longest: 0, receipts: [] };
    if (previous.receipts?.includes(receipt)) return { record: previous, credited: false, duplicate: true };
    const active = previous.deadline > now;
    // Extra lessons on the same Eastern date never postpone expiry or farm days.
    const credited = previous.lastDay !== lessonDay(now);
    const current = credited ? (active ? previous.current + 1 : 1) : (active ? previous.current : 0);
    return { credited, record: { ...previous, current, longest: Math.max(previous.longest || 0, current),
        ...(credited ? { lastDay: lessonDay(now), lastCompletedAt: now, deadline: now + LESSON_DAY_MS, remindedDeadline: null, reminderRetryAt: null } : {}),
        receipts: [...(previous.receipts || []).slice(-127), receipt] } };
}
function poolFor(client) {
    const pool = client.db?.db?.pool || client.db?.pool;
    if (!pool?.connect || client.db?.useFallback) throw new Error('Lesson streak storage is unavailable');
    return pool;
}
async function readRecord(connection, key) {
    const result = await connection.query(`SELECT value FROM ${pgConfig.tables.temp_data} WHERE key = $1`, [key]);
    const value = result.rows[0]?.value;
    return typeof value === 'string' ? JSON.parse(value) : value;
}
async function writeRecord(connection, key, record) {
    await connection.query(`INSERT INTO ${pgConfig.tables.temp_data} (key, value, expires_at)
        VALUES ($1, $2::jsonb, NULL) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, expires_at = NULL`, [key, JSON.stringify(record)]);
}
function lessonRecoveryStatus(record, now) {
    if (!record?.current || !record.deadline) return { status: 'none' };
    if (record.deadline > now) return { status: 'active' };
    const recoveryEndsAt = record.deadline + STREAK_RECOVERY_MS;
    return {
        status: now < recoveryEndsAt ? 'recoverable' : 'closed',
        missedDeadline: record.deadline,
        recoveryEndsAt,
        current: record.current,
        longest: record.longest,
    };
}

export async function getLessonRecovery(client, userId) {
    const record = await readRecord(poolFor(client), prefix + userId);
    return lessonRecoveryStatus(record, Date.now());
}

export async function redeemLessonFreeze(client, guildId, userId, missedDeadline, now) {
    const key = prefix + userId;
    const connection = await poolFor(client).connect();
    try {
        await connection.query('BEGIN');
        await connection.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
        const record = await readRecord(connection, key);
        const redeemedAt = now ?? Date.now();
        const recovery = lessonRecoveryStatus(record, redeemedAt);
        let result = recovery;
        if (record?.lastFreeze?.missedDeadline === missedDeadline) {
            result = { status: 'restored', ...record.lastFreeze };
        } else if (recovery.status === 'recoverable' && recovery.missedDeadline === missedDeadline) {
            const debit = await connection.query(MERIT_REDEMPTION_DEBIT_SQL, [guildId, userId, STREAK_FREEZE_COST]);
            if (debit.rowCount) {
                const deadline = redeemedAt + LESSON_DAY_MS;
                const lastFreeze = { missedDeadline, deadline, current: record.current };
                await writeRecord(connection, key, {
                    ...record, deadline, lastFreeze, remindedDeadline: null, reminderRetryAt: null,
                });
                result = { status: 'restored', ...lastFreeze };
            } else {
                result = { status: 'insufficient' };
            }
        }
        await connection.query('COMMIT');
        return result;
    } catch (error) {
        await connection.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        connection.release();
    }
}
export function streakBonus(record, credited) {
    if (!credited) return { amount: 0, daily: 0, completed: [] };
    const completed = LESSON_CHALLENGES.filter(c => record.challenges?.[c.days]?.accepted && !record.challenges[c.days].claimed && record.current >= c.days);
    return { daily: 50 + record.current, amount: 50 + record.current + completed.reduce((sum, c) => sum + c.bonus, 0), completed };
}
async function awardBonus(connection, session, client, amount, receipt) {
    if (!amount || !session.guildId) return;
    const starting = client.config?.economy?.startingBalance ?? DEFAULT_ECONOMY_DATA.wallet;
    if (!Number.isSafeInteger(starting) || starting < 0) throw new Error('Invalid starting wallet');
    await connection.query(`INSERT INTO ${pgConfig.tables.guilds} (id) VALUES ($1) ON CONFLICT (id) DO NOTHING`, [session.guildId]);
    await connection.query(`INSERT INTO ${pgConfig.tables.users} (id) VALUES ($1) ON CONFLICT (id) DO NOTHING`, [session.userId]);
    const saved = await connection.query(STUDY_AWARD_SQL, [session.guildId, session.userId, amount, receipt, starting, 0]);
    if (!saved.rows.length) throw new Error('Streak bonus wallet update failed');
    return Number(saved.rows[0].balance);
}
export async function acceptLessonChallenge(session, client, days) {
    const challenge = LESSON_CHALLENGES.find(c => c.days === days);
    if (!challenge || !session.guildId || !session.lessonStreakRecorded) throw new Error('Complete a qualifying lesson in this server first.');
    const connection = await poolFor(client).connect();
    const key = prefix + session.userId;
    try {
        await connection.query('BEGIN');
        await connection.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
        const record = await readRecord(connection, key);
        const current = record?.deadline > Date.now() ? record.current : 0;
        if (!record || current >= days || record.challenges?.[days]?.claimed) throw new Error('This challenge must be accepted before reaching its target.');
        record.challenges = { ...record.challenges, [days]: { ...record.challenges?.[days], accepted: true } };
        await writeRecord(connection, key, record);
        await connection.query('COMMIT');
        session.lessonStreak.challenges = record.challenges;
    } catch (error) { await connection.query('ROLLBACK').catch(() => {}); throw error; }
    finally { connection.release(); }
}
export async function saveLessonStreak(session, client, now, restartDeadline) {
    if (!qualifiesForLessonStreak(session) || session.lessonStreakRecorded) return;
    const connection = await poolFor(client).connect();
    const key = prefix + session.userId;
    try {
        await connection.query('BEGIN');
        await connection.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
        const previous = await readRecord(connection, key);
        const completedAt = now ?? Date.now();
        const receipt = session.rewardId || session.id;
        const recovery = lessonRecoveryStatus(previous, completedAt);
        if (recovery.missedDeadline && recovery.missedDeadline !== restartDeadline &&
            !previous.receipts?.includes(receipt)) {
            await connection.query('COMMIT');
            session.lessonStreakRecovery = recovery;
            session.lessonStreakError = false;
            return;
        }
        const result = advanceLessonStreak(previous, receipt, completedAt);
        const bonus = streakBonus(result.record, result.credited);
        // Wallet and streak share a transaction: neither can commit on its own.
        const balance = await awardBonus(connection, session, client, bonus.amount, `lesson-streak:${session.userId}:${result.record.lastDay}`);
        if (session.guildId) {
            for (const challenge of bonus.completed) result.record.challenges[challenge.days] = { accepted: true, claimed: true };
        }
        await writeRecord(connection, key, { ...result.record, userId: session.userId });
        await connection.query('COMMIT');
        session.lessonStreakRecovery = null;
        session.lessonStreak = { ...result.record, credited: result.credited, bonus: session.guildId ? bonus.amount : 0, dailyBonus: session.guildId ? bonus.daily : 0, completedChallenges: session.guildId ? bonus.completed : [] };
        if (balance !== undefined && session.reward?.status === 'saved') session.reward.balance = balance;
        session.lessonStreakRecorded = true;
        session.lessonStreakError = false;
    } catch (error) {
        await connection.query('ROLLBACK').catch(() => {});
        throw error;
    } finally { connection.release(); }
}
export async function updateLessonStreak(session, client, restartDeadline) {
    if (!qualifiesForLessonStreak(session) || session.lessonStreakRecorded) return;
    try { await saveLessonStreak(session, client, undefined, restartDeadline); }
    catch (error) { session.lessonStreakError = true; logger.warn('Lesson streak save failed', { message: error.message }); }
}
export function lessonReminderDue(record, now) {
    return Boolean(record?.deadline > now && record.deadline - now <= LESSON_WARNING_MS
        && record.remindedDeadline !== record.deadline && !(record.reminderRetryAt > now));
}
let checking = false;
export async function checkLessonStreakReminders(client, now = Date.now()) {
    if (checking) return;
    checking = true;
    try {
        const pool = poolFor(client);
        const due = await pool.query(`SELECT key FROM ${pgConfig.tables.temp_data}
            WHERE key LIKE 'lesson-streak:%' AND (value->>'deadline')::bigint > $1
            AND (value->>'deadline')::bigint <= $2
            AND (value->>'remindedDeadline') IS DISTINCT FROM (value->>'deadline')
            AND COALESCE((value->>'reminderRetryAt')::bigint, 0) <= $1
            ORDER BY (value->>'deadline')::bigint LIMIT 100`, [now, now + LESSON_WARNING_MS]);
        for (const { key } of due.rows) {
            const connection = await pool.connect();
            try {
                await connection.query('BEGIN');
                const lock = await connection.query('SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS acquired', [key]);
                if (!lock.rows[0]?.acquired) { await connection.query('ROLLBACK'); continue; }
                const record = await readRecord(connection, key);
                if (lessonReminderDue(record, Date.now())) {
                    try {
                        const user = await client.users.fetch(record.userId);
                        await user.send({ content: `${LESSON_FIRE_EMOJI} Your **${record.current}-day lesson streak** expires <t:${Math.floor(record.deadline / 1000)}:R> (<t:${Math.floor(record.deadline / 1000)}:f>).\nUse /test and answer every question in a full lab set, or answer at least 25 lecture questions in one session, before that deadline to keep it. Only one credit per Eastern date; if you already earned today’s credit, the next credit opens after midnight Eastern.\nIf you miss the deadline, you have 48 hours to redeem a Study Streak Freeze for ${freezePrice} Merit Coins in <#${REWARD_SHOP_CHANNEL_ID}>.`, allowedMentions: { parse: [] } });
                        record.remindedDeadline = record.deadline;
                        record.reminderRetryAt = null;
                    } catch (error) {
                        record.reminderRetryAt = Date.now() + 15 * 60 * 1000;
                        logger.warn('Lesson streak DM failed', { userId: record.userId, message: error.message });
                    }
                    await writeRecord(connection, key, record);
                }
                await connection.query('COMMIT');
            } catch (error) {
                await connection.query('ROLLBACK').catch(() => {});
                logger.warn('Lesson streak reminder failed', { message: error.message });
            } finally { connection.release(); }
        }
    } finally { checking = false; }
}
