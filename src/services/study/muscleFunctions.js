import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import { matchesLabAnswer } from './answerMatching.js';
import pgConfig from '../../config/database/postgres.js';

export const activeMuscleFunctions = question => question.pairedMuscle.functions.filter(f => !(question.pairedMuscle.off || []).includes(f.id));
export function configureMuscleFunctions(question, off = []) {
    const pairedMuscle = { ...question.pairedMuscle, off: [...off] };
    const next = { ...question, pairedMuscle };
    const active = activeMuscleFunctions(next);
    next.functionOptions = active.length ? [active.map(f => f.label).join('; '), ...pairedMuscle.distractors.slice(0, 3)] : [];
    next.explanation = active.length ? `${question.modelName || pairedMuscle.names[0]}: ${active.map(f => f.label).join('; ')}.` : `${question.modelName || pairedMuscle.names[0]}. Function questions are OFF for you; only identification is required.`;
    return next;
}
export function gradeMuscleAnswer(question, answer) {
    if (!answer || typeof answer !== 'object') return { muscle: false, functions: false };
    const muscle = typeof answer.muscle === 'string' && matchesLabAnswer(answer.muscle, question.pairedMuscle.names, question.pairedMuscle.competingNames || []);
    const expected = activeMuscleFunctions(question);
    if (!expected.length) return { muscle, functions: true };
    if (Array.isArray(answer.functionIds)) {
        return { muscle, functions: answer.functionIds.length === expected.length && new Set(answer.functionIds).size === expected.length && expected.every(f => answer.functionIds.includes(f.id)) };
    }
    if (typeof answer.functions !== 'string' || answer.functions.length > 600) return { muscle, functions: false };
    const text = answer.functions.trim();
    const parts = expected.length === 1 && matchesLabAnswer(text, expected[0].accepted, expected[0].competing || [])
        ? [text] : text.split(/\n|;|,|\band\b/i).map(s => s.trim()).filter(Boolean);
    const match = (index, used) => index === expected.length || parts.some((part, i) => !used.has(i)
        && matchesLabAnswer(part, expected[index].accepted, expected[index].competing || []) && match(index + 1, new Set([...used, i])));
    return { muscle, functions: parts.length === expected.length && match(0, new Set()) };
}
export const muscleAnswerText = question => question.pairedMuscle.names[0] + (activeMuscleFunctions(question).length ? ` — ${activeMuscleFunctions(question).map(f => f.label).join('; ')}` : '');
const actionId = (s, action, suffix = '') => `study:${action}:${s.userId}:${s.id}:${s.index}:${s.revision}${suffix ? ':' + suffix : ''}`;
export const muscleFunctionButton = session => new ButtonBuilder().setCustomId(actionId(session, 'musclefunctions')).setLabel('Choose functions').setStyle(ButtonStyle.Secondary);
export function muscleFunctionPanel(session, question, off, includeFunctions = true) {
    const active = question.pairedMuscle.functions.filter(f => !off.includes(f.id));
    const buttons = question.pairedMuscle.functions.map(f => new ButtonBuilder()
        .setCustomId(actionId(session, 'musclefunctiontoggle', `${off.includes(f.id) ? 'on' : 'off'}|${f.id}`))
        .setLabel(`${off.includes(f.id) ? 'OFF' : 'ON'} · ${f.label}`.slice(0, 80)).setDisabled(!includeFunctions).setStyle(off.includes(f.id) ? ButtonStyle.Secondary : ButtonStyle.Success));
    const rows = [];
    for (let i = 0; i < buttons.length; i += 5) rows.push(new ActionRowBuilder().addComponents(buttons.slice(i, i + 5)));
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(actionId(session, 'musclefunctionmode', includeFunctions ? 'off' : 'on')).setLabel(includeFunctions ? 'Names only · all muscles' : 'Include functions · all muscles').setStyle(ButtonStyle.Primary)));
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(actionId(session, 'musclefunctionreturn')).setLabel('Back to question').setStyle(ButtonStyle.Primary)));
    return { embeds: [new EmbedBuilder().setTitle('Choose muscle functions').setDescription(`**${question.modelName}**\n${active.length} of ${question.pairedMuscle.functions.length} functions ON. Turn every function OFF for identification-only practice, or leave just one for practical-style practice. These choices affect only you.\nChanges apply to your unanswered card and future visits. An already submitted answer keeps its original requirements.`)], components: rows, allowedMentions: { parse: [] } };
}
const preferenceKey = (guildId, userId, muscleId) => `muscle-functions:${guildId || 'dm'}:${userId}:${muscleId}`;
function poolFor(client) {
    const pool = client.db?.db?.pool || client.db?.pool;
    if (!pool?.query || client.db?.useFallback) throw new Error('Function preferences are unavailable. Your saved choices have not changed.');
    return pool;
}
const modeKey = (guildId, userId) => `muscle-functions-mode:${guildId || 'dm'}:${userId}`;
export async function getMuscleFunctionMode(client, guildId, userId) {
    const result = await poolFor(client).query(`SELECT value FROM ${pgConfig.tables.temp_data} WHERE key = $1`, [modeKey(guildId, userId)]);
    const value = result.rows[0]?.value;
    return (typeof value === 'string' ? JSON.parse(value) : value)?.includeFunctions !== false;
}
export async function setMuscleFunctionMode(client, guildId, userId, includeFunctions) {
    if (typeof includeFunctions !== 'boolean') throw new Error('Invalid function mode');
    await poolFor(client).query(`INSERT INTO ${pgConfig.tables.temp_data} (key, value, expires_at) VALUES ($1, $2::jsonb, NULL)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, expires_at = NULL`, [modeKey(guildId, userId), JSON.stringify({ includeFunctions })]);
}
export async function getMuscleFunctionPreferences(client, guildId, userId, question) {
    const result = await poolFor(client).query(`SELECT value FROM ${pgConfig.tables.temp_data} WHERE key = $1`, [preferenceKey(guildId, userId, question.labModelId)]);
    const value = result.rows[0]?.value;
    if (!await getMuscleFunctionMode(client, guildId, userId)) return question.pairedMuscle.functions.map(f => f.id);
    return (typeof value === 'string' ? JSON.parse(value) : value)?.off || [];
}
export async function setMuscleFunctionPreference(client, session, question, functionId, enabled) {
    if (!question.pairedMuscle.functions.some(f => f.id === functionId)) throw new Error('Unknown muscle function');
    const connection = await poolFor(client).connect();
    const key = preferenceKey(session.guildId, session.userId, question.labModelId);
    try {
        await connection.query('BEGIN');
        await connection.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
        const stored = await connection.query(`SELECT value FROM ${pgConfig.tables.temp_data} WHERE key = $1`, [key]);
        const value = stored.rows[0]?.value;
        const off = new Set((typeof value === 'string' ? JSON.parse(value) : value)?.off || []);
        if (enabled) off.delete(functionId); else off.add(functionId);
        configureMuscleFunctions(question, [...off]);
        await connection.query(`INSERT INTO ${pgConfig.tables.temp_data} (key, value, expires_at) VALUES ($1, $2::jsonb, NULL)
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, expires_at = NULL`, [key, JSON.stringify({ off: [...off] })]);
        await connection.query('COMMIT');
        return [...off];
    } catch (error) { await connection.query('ROLLBACK').catch(() => {}); throw error; }
    finally { connection.release(); }
}
