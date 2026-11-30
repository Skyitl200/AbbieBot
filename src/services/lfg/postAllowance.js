import { pgConfig } from '../../config/database/postgres.js';
import { MERIT_REDEMPTION_DEBIT_SQL, REWARD_SHOP_CHANNEL_ID } from '../../utils/meritRewards.js';
import { memberHasSponsorRole } from '../microbemon/catchLimits.js';
import { DEFAULT_SUBSCRIBER_ROLE_ID } from '../study/usageLimit.js';

export const FREE_LFG_LIMIT = 3;
export const BONUS_LFG_COST = 500;
const LFG_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isLfgSponsor(interaction) {
    const roles = interaction.member?.roles;
    return [DEFAULT_SUBSCRIBER_ROLE_ID, process.env.SUBSCRIBER_ROLE_ID].some(id =>
        id && (roles?.cache?.has(id) || (Array.isArray(roles) && roles.includes(id))))
        || memberHasSponsorRole(interaction.member, interaction.guild)
        || memberHasSponsorRole(interaction.member, interaction.guild, null);
}

function poolFor(client) {
    const db = client?.db;
    const pool = db?.db?.pool || db?.pool;
    if (db?.useFallback || !pool?.connect) throw new Error('Persistent LFG allowance storage is unavailable');
    return pool;
}

function allowanceKey(guildId, userId) {
    return `lfg:usage:${guildId}:${userId}`;
}

async function getFreePosts(db, key, now) {
    const { rows: [row] } = await db.query(
        `SELECT value FROM ${pgConfig.tables.temp_data} WHERE key = $1 AND (expires_at IS NULL OR expires_at > NOW())`,
        [key],
    );
    const history = typeof row?.value === 'string' ? JSON.parse(row.value) : row?.value;
    return (Array.isArray(history) ? history : []).map(Number)
        .filter(at => Number.isFinite(at) && at > now - LFG_WINDOW_MS).sort((a, b) => a - b);
}

async function getUnusedBonus(db, guildId, userId) {
    const { rows: [bonus] } = await db.query(
        `SELECT confirmation_id FROM reward_lfg_posts
         WHERE guild_id = $1 AND user_id = $2 AND used_at IS NULL
         ORDER BY confirmation_id LIMIT 1`,
        [guildId, userId],
    );
    return bonus;
}

export function lfgLimitMessage(resetAt) {
    return `You can publish **${FREE_LFG_LIMIT} free LFG posts every 24 hours**. Your next free post is available <t:${Math.ceil(resetAt / 1000)}:R>. Redeem a **Bonus /lfg Post** for **${BONUS_LFG_COST} Merit Coins** in <#${REWARD_SHOP_CHANNEL_ID}>. Sponsors have unlimited posts.`;
}

async function withAllowanceLock(client, guildId, userId, action) {
    const key = allowanceKey(guildId, userId);
    const db = await poolFor(client).connect();
    try {
        await db.query('BEGIN');
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
        const result = await action(db, key);
        await db.query('COMMIT');
        return result;
    } catch (error) {
        await db.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        db.release();
    }
}

export function getLfgAllowance(client, guildId, userId) {
    return withAllowanceLock(client, guildId, userId, async (db, key) => {
        const freePosts = await getFreePosts(db, key, Date.now());
        if (freePosts.length < FREE_LFG_LIMIT) return { allowed: true };
        if (await getUnusedBonus(db, guildId, userId)) return { allowed: true, bonus: true };
        return { allowed: false, resetAt: freePosts[freePosts.length - FREE_LFG_LIMIT] + LFG_WINDOW_MS };
    });
}

export function redeemBonusLfgPost(client, guildId, userId, confirmationId) {
    return withAllowanceLock(client, guildId, userId, async (db, key) => {
        const receipt = await db.query(
            'SELECT used_at FROM reward_lfg_posts WHERE confirmation_id = $1 AND guild_id = $2 AND user_id = $3',
            [confirmationId, guildId, userId],
        );
        if (receipt.rowCount) return receipt.rows[0].used_at ? 'used' : 'redeemed';

        const freePosts = await getFreePosts(db, key, Date.now());
        if (freePosts.length < FREE_LFG_LIMIT) return 'free-available';

        const debit = await db.query(MERIT_REDEMPTION_DEBIT_SQL, [guildId, userId, BONUS_LFG_COST]);
        if (!debit.rowCount) return 'insufficient';

        await db.query(
            'INSERT INTO reward_lfg_posts (confirmation_id, guild_id, user_id) VALUES ($1, $2, $3)',
            [confirmationId, guildId, userId],
        );
        return 'redeemed';
    });
}

export async function publishWithLfgAllowance(interaction, client, publish) {
    if (isLfgSponsor(interaction)) return publish();

    const guildId = interaction.guildId;
    const userId = interaction.user.id;
    return withAllowanceLock(client, guildId, userId, async (db, key) => {
        const freePosts = await getFreePosts(db, key, Date.now());
        if (freePosts.length < FREE_LFG_LIMIT) {
            const postedAt = Date.now();
            await db.query(
                `INSERT INTO ${pgConfig.tables.temp_data} (key, value, expires_at) VALUES ($1, $2, $3)
                 ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at`,
                [key, JSON.stringify([...freePosts, postedAt]), new Date(postedAt + LFG_WINDOW_MS)],
            );
        } else {
            const bonus = await getUnusedBonus(db, guildId, userId);
            if (!bonus) return { error: lfgLimitMessage(freePosts[freePosts.length - FREE_LFG_LIMIT] + LFG_WINDOW_MS) };

            await db.query(
                'UPDATE reward_lfg_posts SET used_at = CURRENT_TIMESTAMP WHERE confirmation_id = $1',
                [bonus.confirmation_id],
            );
        }

        // An unsuccessful Discord send throws and rolls back the allowance change.
        return publish();
    });
}
