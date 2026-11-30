import { PermissionFlagsBits, RESTJSONErrorCodes } from 'discord.js';
import { pgConfig } from '../config/database/postgres.js';
import { pgDb } from '../utils/database.js';
import { logger } from '../utils/logger.js';

export const COLOR_PASS_COST = 10_000;

async function withPassLock(guildId, userId, operation) {
    const db = await pgDb.pool.connect();
    try {
        await db.query('BEGIN');
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
            `reward-color:${guildId}:${userId}`,
        ]);
        const result = await operation(db);
        await db.query('COMMIT');
        return result;
    } catch (error) {
        await db.query('ROLLBACK').catch(rollbackError => {
            logger.error('Color pass rollback failed', rollbackError);
        });
        throw error;
    } finally {
        db.release();
    }
}

function configuredColorRoleIds() {
    return [...new Set((process.env.REWARD_COLOR_ROLE_IDS ?? '').split(',')
        .map(id => id.trim()).filter(id => /^\d{17,20}$/.test(id)))].slice(0, 25);
}

export async function getColorPalette(guild) {
    const ids = configuredColorRoleIds();
    if (!ids.length || !guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) return [];
    const roles = await guild.roles.fetch();
    return ids.map(id => roles.get(id))
        .filter(role => role?.editable && role.id !== guild.id && role.color !== 0 && role.permissions.bitfield === 0n);
}

export async function redeemColorPass(guildId, userId, confirmationId) {
    return withPassLock(guildId, userId, async db => {
        const previous = await db.query(
            'SELECT expires_at FROM reward_color_redemptions WHERE confirmation_id = $1 AND guild_id = $2 AND user_id = $3',
            [confirmationId, guildId, userId],
        );
        if (previous.rowCount) return previous.rows[0].expires_at;

        const debit = await db.query(
            `UPDATE ${pgConfig.tables.economy}
             SET balance = balance - $3,
                 data = jsonb_set(
                     COALESCE(NULLIF(data, '{}'::jsonb), jsonb_build_object('bank', bank)),
                     '{wallet}', to_jsonb(balance - $3)
                 ),
                 updated_at = CURRENT_TIMESTAMP
             WHERE guild_id = $1 AND user_id = $2 AND balance >= $3`,
            [guildId, userId, COLOR_PASS_COST],
        );
        if (!debit.rowCount) return null;

        const { rows: [{ expires_at: expiresAt }] } = await db.query(
            `INSERT INTO reward_color_passes (guild_id, user_id, expires_at)
             VALUES ($1, $2, clock_timestamp() + INTERVAL '720 hours')
             ON CONFLICT (guild_id, user_id) DO UPDATE SET expires_at =
                 GREATEST(reward_color_passes.expires_at, clock_timestamp()) + INTERVAL '720 hours'
             RETURNING expires_at`,
            [guildId, userId],
        );
        await db.query(
            'INSERT INTO reward_color_redemptions (confirmation_id, guild_id, user_id, expires_at) VALUES ($1, $2, $3, $4)',
            [confirmationId, guildId, userId, expiresAt],
        );
        return expiresAt;
    });
}

export async function hasActiveColorPass(guildId, userId) {
    const { rowCount } = await pgDb.pool.query(
        'SELECT 1 FROM reward_color_passes WHERE guild_id = $1 AND user_id = $2 AND expires_at > clock_timestamp()',
        [guildId, userId],
    );
    return rowCount > 0;
}

export async function pickColor(guild, userId, roleId) {
    return withPassLock(guild.id, userId, async db => {
        const { rows: [pass] } = await db.query(
            `SELECT color_role_id FROM reward_color_passes
             WHERE guild_id = $1 AND user_id = $2 AND expires_at > clock_timestamp()`,
            [guild.id, userId],
        );
        if (!pass) return 'expired';

        const palette = await getColorPalette(guild);
        if (!palette.some(role => role.id === roleId)) return 'unavailable';
        const member = await guild.members.fetch({ user: userId, force: true });
        const previousRoleIds = new Set([...palette.map(role => role.id), pass.color_role_id]);
        for (const previousRoleId of previousRoleIds) {
            if (previousRoleId !== roleId && member.roles.cache.has(previousRoleId)) {
                await member.roles.remove(previousRoleId, 'Merit Rewards color change');
            }
        }
        await member.roles.add(roleId, 'Merit Rewards color selection');
        await db.query(
            'UPDATE reward_color_passes SET color_role_id = $3 WHERE guild_id = $1 AND user_id = $2',
            [guild.id, userId, roleId],
        );
        return 'selected';
    });
}

export async function reconcileColorPasses(client) {
    if (!client.isReady() || !pgDb.pool) return;
    const { rows } = await pgDb.pool.query(
        'SELECT guild_id, user_id FROM reward_color_passes WHERE expires_at <= clock_timestamp()',
    );
    for (const { guild_id: guildId, user_id: userId } of rows) {
        const guild = client.guilds.cache.get(guildId);
        if (!guild?.available) continue;
        try {
            await withPassLock(guildId, userId, async db => {
                const { rows: [pass] } = await db.query(
                    `SELECT color_role_id FROM reward_color_passes
                     WHERE guild_id = $1 AND user_id = $2 AND expires_at <= clock_timestamp()`,
                    [guildId, userId],
                );
                if (!pass) return;

                const colorRoleIds = new Set([...configuredColorRoleIds(), pass.color_role_id]);
                if (pass.color_role_id || colorRoleIds.size > 1) {
                    const member = await guild.members.fetch({ user: userId, force: true }).catch(error => {
                        if (error.code !== RESTJSONErrorCodes.UnknownMember) throw error;
                        return null;
                    });
                    for (const roleId of colorRoleIds) {
                        if (member?.roles.cache.has(roleId)) {
                            await member.roles.remove(roleId, 'Merit Rewards color pass expired');
                        }
                    }
                }
                await db.query('DELETE FROM reward_color_passes WHERE guild_id = $1 AND user_id = $2', [guildId, userId]);
            });
        } catch (error) {
            logger.error('Color pass expiration failed', { guildId, userId, error });
        }
    }
}
