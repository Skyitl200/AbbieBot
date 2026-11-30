import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceLessonStreak, qualifiesForLessonStreak, streakBonus, lessonReminderDue, lessonDay, LESSON_DAY_MS as DAY, saveLessonStreak, redeemLessonFreeze, acceptLessonChallenge, checkLessonStreakReminders } from '../src/services/study/lessonStreaks.js';
import { createStudySession } from '../src/services/study/sessions.js';
import { handleStudyInteraction, resultMessage } from '../src/services/study/interface.js';
import { selectReward, confirmLessonFreeze } from '../src/commands/Economy/reward-shop.js';
import { MERIT_REDEMPTION_DEBIT_SQL, REWARD_SHOP_CHANNEL_ID } from '../src/utils/meritRewards.js';
import { STUDY_AWARD_SQL } from '../src/services/study/rewards.js';
const at = Date.parse('2026-11-29T15:00:00Z');
const session = (classId = 'ap_lecture', answers = 25, total = 50) => ({ userId: 'user', guildId: 'guild', rewardId: 'session', classId, questions: Array(total).fill({}), answeredQuestions: new Map(Array.from({ length: answers }, (_, i) => [i, {}])), reward: { status: 'saved', balance: 0 } });

test('lab requires a full set without skipped answers; lecture qualifies at 25, regardless of score', () => {
    assert.equal(qualifiesForLessonStreak(session('ap_lecture', 24)), false);
    assert.equal(qualifiesForLessonStreak(session()), true);
    for (const course of ['ap_lab', 'micro_lab', 'chem_lab']) {
        const s = { ...session(course, 9, 10), fullLabSet: true };
        assert.equal(qualifiesForLessonStreak(s), false);
        s.answeredQuestions.set(9, {});
        assert.equal(qualifiesForLessonStreak(s), true);
        s.fullLabSet = false; assert.equal(qualifiesForLessonStreak(s), false);
    }
    assert.equal(qualifiesForLessonStreak(session('unknown')), false);
});
test('Eastern calendar credit, rolling deadline, duplicate receipts and expiry boundary', () => {
    const first = advanceLessonStreak(null, 'a', at).record;
    assert.equal(first.current, 1); assert.equal(first.deadline, at + DAY);
    const repeat = advanceLessonStreak(first, 'b', at + 3600000);
    assert.equal(repeat.credited, false); assert.equal(repeat.record.deadline, first.deadline);
    const tomorrow = advanceLessonStreak(repeat.record, 'c', at + DAY - 1);
    assert.equal(tomorrow.record.current, 2);
    assert.equal(advanceLessonStreak(tomorrow.record, 'c', at + 2 * DAY).duplicate, true);
    const expired = advanceLessonStreak(tomorrow.record, 'd', tomorrow.record.deadline).record;
    assert.equal(expired.current, 1); assert.equal(expired.longest, 2);
    assert.equal(lessonDay(Date.parse('2026-11-30T04:59:00Z')), '2026-11-29');
    assert.equal(lessonDay(Date.parse('2026-11-30T05:00:00Z')), '2026-11-30');
});
test('DST still uses exactly 24 elapsed hours and only one credit per Eastern date', () => {
    const before = Date.parse('2026-11-01T04:30:00Z');
    const first = advanceLessonStreak(null, 'a', before).record;
    const repeat = advanceLessonStreak(first, 'b', before + 23 * 3600000);
    assert.equal(repeat.credited, false);
    assert.equal(first.deadline - before, DAY);
    const expiredSameDate = advanceLessonStreak(first, 'c', first.deadline);
    assert.equal(expiredSameDate.credited, false);
    assert.equal(expiredSameDate.record.current, 0);
});
test('daily reward and optional milestones cannot be paid twice', () => {
    assert.equal(streakBonus({ current: 1 }, true).amount, 51);
    assert.equal(streakBonus({ current: 365 }, true).amount, 415);
    const r = { current: 25, challenges: { 25: { accepted: true } } };
    assert.equal(streakBonus(r, true).amount, 1075);
    assert.equal(streakBonus(r, false).amount, 0);
    r.challenges[25].claimed = true;
    assert.equal(streakBonus(r, true).amount, 75);
    assert.equal(streakBonus({ current: 50, challenges: { 50: { accepted: true } } }, true).amount, 2600);
    assert.equal(streakBonus({ current: 25 }, true).amount, 75);
});
test('warning window includes exactly two hours and excludes expired or already warned streaks', () => {
    const r = { deadline: at + DAY };
    assert.equal(lessonReminderDue(r, at + 22 * 3600000 - 1), false);
    assert.equal(lessonReminderDue(r, at + 22 * 3600000), true);
    assert.equal(lessonReminderDue(r, r.deadline), false);
    assert.equal(lessonReminderDue({ ...r, remindedDeadline: r.deadline }, r.deadline - 1), false);
    assert.equal(lessonReminderDue({ ...r, reminderRetryAt: r.deadline }, r.deadline - 1), false);
});

// Transactional fake keeps committed state separate so rollback and response-loss
// retries exercise the persistence boundary rather than just inspecting SQL text.
function database(initial = null, initialBalance = 100) {
    let record = structuredClone(initial), balance = initialBalance, staged, failWallet = false, loseCommit = false;
    const events = [];
    const connection = {
        release() {},
        async query(sql, args) {
            events.push(sql);
            if (sql === 'BEGIN') { staged = { record: structuredClone(record), balance }; return {}; }
            if (sql === 'ROLLBACK') { staged = null; return {}; }
            if (sql === 'COMMIT') { record = staged.record; balance = staged.balance; staged = null; if (loseCommit) { loseCommit = false; throw new Error('response lost'); } return {}; }
            if (sql.includes('pg_try_advisory')) return { rows: [{ acquired: true }] };
            if (sql.includes('pg_advisory')) return { rows: [] };
            if (sql.startsWith('SELECT value')) return { rows: staged.record ? [{ value: structuredClone(staged.record) }] : [] };
            if (sql === MERIT_REDEMPTION_DEBIT_SQL) {
                if (staged.balance < args[2]) return { rowCount: 0 };
                staged.balance -= args[2];
                return { rowCount: 1 };
            }
            if (sql === STUDY_AWARD_SQL) { if (failWallet) throw new Error('wallet unavailable'); staged.balance += args[2]; return { rows: [{ balance: staged.balance }] }; }
            if (sql.startsWith('INSERT INTO temp_data')) { staged.record = JSON.parse(args[1]); return {}; }
            return { rows: [] };
        },
    };
    const pool = { connect: async () => connection, query: async (sql, args) => { if (sql.startsWith('SELECT value')) return { rows: record ? [{ value: structuredClone(record) }] : [] }; if (sql === STUDY_AWARD_SQL) { balance += args[2]; return { rows: [{ balance }] }; } if (sql.startsWith('SELECT COALESCE')) return { rows: [{ balance }] }; return { rows: record ? [{ key: 'lesson-streak:user' }] : [] }; } };
    return { client: { db: { pool, get: async () => null, set: async () => true }, config: {}, users: { fetch: async () => ({ send: async () => {} }) } },
        get record() { return record; }, get balance() { return balance; }, events,
        failWallet(value) { failWallet = value; }, loseCommit() { loseCommit = true; } };
}
test('streak and coins commit together; repeat sessions on the same day pay nothing', async () => {
    const db = database(); const s = session();
    await saveLessonStreak(s, db.client, at);
    assert.equal(db.record.current, 1); assert.equal(db.balance, 151); assert.equal(s.reward.balance, 151);
    await saveLessonStreak(s, db.client, at);
    await saveLessonStreak({ ...session(), rewardId: 'second' }, db.client, at + 1);
    assert.equal(db.balance, 151);
    assert.ok(db.events.some(sql => sql.includes('pg_advisory_xact_lock')));
});
test('wallet failure rolls back streak; lost commit acknowledgement retries without a second payout', async () => {
    const db = database(); const s = session(); db.failWallet(true);
    await assert.rejects(saveLessonStreak(s, db.client, at));
    assert.equal(db.record, null); assert.equal(db.balance, 100); assert.equal(s.lessonStreakRecorded, undefined);
    db.failWallet(false); db.loseCommit();
    await assert.rejects(saveLessonStreak(s, db.client, at));
    assert.equal(db.balance, 151);
    await saveLessonStreak(s, db.client, at);
    assert.equal(db.balance, 151); assert.equal(db.record.current, 1);
});
test('challenges require opt-in before target and claim a persistent one-time bonus', async () => {
    const first = advanceLessonStreak(null, 'a', at).record;
    const db = database(first); const s = { ...session(), lessonStreakRecorded: true, lessonStreak: first };
    await acceptLessonChallenge(s, db.client, 25);
    assert.equal(db.record.challenges[25].accepted, true);
    const initial = { ...db.record, current: 24, lastDay: lessonDay(at), deadline: at + DAY, userId: 'user' };
    const milestone = database(initial);
    await saveLessonStreak(session(), milestone.client, at + DAY - 1);
    assert.equal(milestone.balance, 1175); assert.equal(milestone.record.challenges[25].claimed, true);
    await assert.rejects(acceptLessonChallenge({ ...s, lessonStreak: milestone.record }, milestone.client, 25));
});
test('reminders survive worker restarts, suppress successful duplicates and retry closed DMs', async () => {
    const now = Date.now(); const record = { current: 5, userId: 'user', deadline: now + 3600000 };
    const db = database(record); let sends = 0;
    db.client.users.fetch = async () => ({ send: async () => { sends++; } });
    await checkLessonStreakReminders(db.client, now);
    await checkLessonStreakReminders(db.client, now);
    assert.equal(sends, 1); assert.equal(db.record.remindedDeadline, record.deadline);
    const failed = database(record);
    failed.client.users.fetch = async () => { throw new Error('DM closed'); };
    await checkLessonStreakReminders(failed.client, now);
    assert.equal(failed.record.remindedDeadline, undefined);
    assert.ok(failed.record.reminderRetryAt > now);
});

test('the 25th lecture answer credits the streak through the real interaction handler and offers challenges', async () => {
    const question = { id: 'streak-q', type: 'multiple_choice', question: 'Which?', options: ['A', 'B', 'C', 'D'], correct: [0], explanation: 'A.', difficulty: 'easy' };
    const s = createStudySession('guild', 'user', Array.from({ length: 30 }, (_, i) => ({ ...question, id: `q${i}` })), 'random');
    s.classId = 'ap_lecture'; s.index = 24;
    s.answeredQuestions = new Map(Array.from({ length: 24 }, (_, i) => [i, {}]));
    const db = database(); const replies = [];
    s.publicQuestionId = 'public-question';
    const publicEdits = [];
    const interaction = { guildId: 'guild', user: { id: 'user' }, customId: `study:choice:user:${s.id}:24:0:0`,
        async deferUpdate() {}, async editReply(payload) { replies.push(payload); }, async reply(payload) { replies.push(payload); },
        async followUp(payload) { replies.push(payload); }, webhook: { async editMessage(id, payload) { publicEdits.push(payload); } } };
    await handleStudyInteraction(interaction, db.client, ['choice', 'user', s.id, '24', '0', '0']);
    assert.equal(s.lessonStreakRecorded, true);
    assert.equal(db.record.current, 1);
    assert.equal(replies[0].flags, 64, 'Streak results are ephemeral');
    assert.ok(replies[0].files.some(file => file.name === 'lesson-streak-celebration.gif'));
    assert.deepEqual(publicEdits, [{ components: [] }], 'Public question receives no streak artwork');
    assert.equal(s.lessonStreakCelebrationShown, true);
    assert.equal(s.reward.status, 'saved', s.reward.error);
    assert.equal(db.balance, 100 + s.reward.amount + 51);
    const payload = resultMessage(s, true);
    const text = JSON.stringify(payload);
    assert.match(text, /Lesson streak/); assert.match(text, /51 Merit Coins/);
    assert.match(text, /challenge25/); assert.match(text, /challenge50/);
    for (const row of payload.components) assert.ok(row.toJSON().components.length <= 5);
    for (const embed of payload.embeds) embed.toJSON();
});


function missedStreak(deadline = at + DAY) {
    return { current: 7, longest: 10, lastDay: lessonDay(deadline - DAY), deadline, userId: 'user' };
}

test('a freeze costs 5,000 and preserves the count until a qualifying lesson is credited', async () => {
    const record = missedStreak();
    const db = database(record, 6000);
    const lesson = session();
    const now = record.deadline + DAY;
    await saveLessonStreak(lesson, db.client, now);
    assert.equal(lesson.lessonStreakRecovery.status, 'recoverable');
    assert.equal(db.balance, 6000);
    assert.equal(db.record.current, 7);

    db.loseCommit();
    await assert.rejects(redeemLessonFreeze(db.client, 'guild', 'user', record.deadline, now), /response lost/);
    const result = await redeemLessonFreeze(db.client, 'guild', 'user', record.deadline, now);
    assert.deepEqual(result, { status: 'restored', current: 7, missedDeadline: record.deadline, deadline: now + DAY });
    assert.equal(db.balance, 1000);
    assert.equal(db.record.current, 7);

    await saveLessonStreak(lesson, db.client, now);
    assert.equal(db.record.current, 8);
    assert.equal(db.record.longest, 10);
    assert.equal(db.balance, 1058);
    await saveLessonStreak(lesson, db.client, now);
    assert.equal(db.balance, 1058);
});

test('the recovery window closes exactly 48 hours after the missed deadline and supports a free restart', async () => {
    const record = missedStreak();
    const cutoff = record.deadline + 2 * DAY;
    const db = database(record, 5000);
    assert.equal((await redeemLessonFreeze(db.client, 'guild', 'user', record.deadline, cutoff)).status, 'closed');
    assert.equal(db.balance, 5000);
    const lesson = session();
    await saveLessonStreak(lesson, db.client, cutoff);
    assert.equal(lesson.lessonStreakRecovery.status, 'closed');
    await saveLessonStreak(lesson, db.client, cutoff, record.deadline);
    assert.equal(db.record.current, 1);
    assert.equal(db.record.longest, 10);
    assert.equal(db.balance, 5051);
});

test('active, stale, and unaffordable freezes never charge coins', async () => {
    const record = missedStreak();
    const db = database(record, 4999);
    assert.equal((await redeemLessonFreeze(db.client, 'guild', 'user', record.deadline, record.deadline - 1)).status, 'active');
    assert.equal((await redeemLessonFreeze(db.client, 'guild', 'user', record.deadline - 1, record.deadline)).status, 'recoverable');
    assert.equal((await redeemLessonFreeze(db.client, 'guild', 'user', record.deadline, record.deadline + 2 * DAY - 1)).status, 'insufficient');
    assert.equal(db.balance, 4999);
    assert.deepEqual(db.record, record);
});

test('the reward shop confirms an eligible freeze and rejects a different buyer', async () => {
    const record = missedStreak(Date.now() - 1000);
    const db = database(record, 5000);
    const interaction = {
        user: { id: 'user' }, guildId: 'guild', channelId: REWARD_SHOP_CHANNEL_ID, values: ['freeze'],
        async deferReply() {}, async deferUpdate() {}, async editReply(reply) { return reply; },
    };
    const offer = await selectReward(interaction, db.client);
    assert.match(offer.content, /5,000 Merit Coins/);
    const customId = offer.components[0].toJSON().components[0].custom_id;
    assert.equal(customId, `hsg_reward_freeze:user:${record.deadline}`);
    const args = customId.split(':').slice(1);
    await confirmLessonFreeze({ ...interaction, user: { id: 'different' } }, db.client, args);
    assert.equal(db.balance, 5000);
    const confirmation = await confirmLessonFreeze(interaction, db.client, args);
    assert.match(confirmation.content, /7-day streak.*saved/);
    assert.equal(db.balance, 0);
});

test('a qualifying study result offers a free restart after the recovery window closes', async () => {
    const record = missedStreak(Date.now() - 3 * DAY);
    const db = database(record, 5000);
    const question = { id: 'recovery-q', type: 'multiple_choice', question: 'Which?', options: ['A', 'B', 'C', 'D'], correct: [0], explanation: 'A.', difficulty: 'easy' };
    const s = createStudySession('guild', 'user', Array.from({ length: 25 }, () => question), 'random');
    s.classId = 'ap_lecture';
    s.index = 24;
    s.answered = true;
    s.lastCorrect = false;
    s.answeredQuestions = new Map(Array.from({ length: 25 }, (_, i) => [i, {}]));
    await saveLessonStreak(s, db.client);
    const buttons = resultMessage(s, false).components.flatMap(row => row.toJSON().components);
    const restart = buttons.find(button => button.label === 'Restart at day 1');
    assert.ok(restart);
    assert.equal(buttons.some(button => button.label === 'Apply lesson'), false);
    const replies = [];
    const interaction = {
        guildId: 'guild', user: { id: 'user' },
        async deferUpdate() {}, async editReply(payload) { replies.push(payload); }, async reply(payload) { replies.push(payload); },
    };
    await handleStudyInteraction(interaction, db.client, restart.custom_id.split(':').slice(1));
    assert.equal(db.record.current, 1);
    assert.equal(db.record.longest, 10);
    assert.equal(db.balance, 5051);
    assert.match(JSON.stringify(replies[0]), /Lesson credited/);
});
