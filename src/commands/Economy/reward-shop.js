import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    StringSelectMenuBuilder,
    MessageFlags,
    SlashCommandBuilder,
} from 'discord.js';
import { MERIT_REDEMPTION_DEBIT_SQL, REWARD_SHOP_CHANNEL_ID } from '../../utils/meritRewards.js';
import { pgDb } from '../../utils/database.js';
import { logger } from '../../utils/logger.js';
import { COLOR_PASS_COST, getColorPalette, redeemColorPass } from '../../services/rewardColorPassService.js';
import { getLessonRecovery, redeemLessonFreeze, STREAK_FREEZE_COST } from '../../services/study/lessonStreaks.js';
import { BONUS_LFG_COST, isLfgSponsor, redeemBonusLfgPost } from '../../services/lfg/postAllowance.js';
import { LFG_CHANNEL_ID } from '../../services/lfg/channelAccess.js';

export const LFG_CONFIRM_ID = 'hsg_reward_lfg';
export const FREEZE_CONFIRM_ID = 'hsg_reward_freeze';
export const COLOR_CONFIRM_ID = 'hsg_reward_color';

const STUDY_ROLE_ID = '1575576483668295840';
const STUDY_ROLE_NAME = 'Sun or Moon I Study';
const STUDY_ROLE_COST = 200_000;

const rewards = [
    ["lfg","Bonus /lfg Post", BONUS_LFG_COST],
    ["freeze","Study Streak Freeze", STREAK_FREEZE_COST],
    ["emoji","Choose a Server Emoji",7000],
    ["xp","24h Double XP",8000],
    ["color","Role Color Pass · 30 days", COLOR_PASS_COST],
    ['study-role', STUDY_ROLE_NAME, STUDY_ROLE_COST],
    ["review","1 Hour Study or TEAS Review Session",350000],
    ["bracelet","HealthScienceGuild Bracelet",450000],
    ["pin","HealthScienceGuild Pin",450000],
    ["premium","1 Month of Premium Membership",500000],
    ["backpack","Large Transparent Waterproof Backpack",1000000],
];

export const REWARD_PICKER_ID = 'hsg_reward_picker';
const formatCoins = new Intl.NumberFormat('en-US');

const compactLabels = {
    review: '1-Hour Study or TEAS Review',
    bracelet: 'HSG Bracelet',
    pin: 'HSG Pin',
    premium: '1 Month of Premium',
    backpack: 'Clear Waterproof HSG Backpack',
};

const rewardDetails = {
    lfg: 'After reaching the 24-hour limit',
    emoji: 'Added for 1 month',
    freeze: 'Recover a missed streak within 48 hours',
    color: 'Choose a display-name color with /color pick',
    'study-role': 'Discord role',
    review: '1-hour study or TEAS review session',
    bracelet: 'HealthScienceGuild Bracelet',
    pin: 'HealthScienceGuild Pin',
    backpack: 'Large transparent waterproof backpack with HSG logo',
};

function formatShop(guild) {
    const emoji = (id, name) =>
        guild?.client?.emojis?.cache?.get(id)?.toString() ?? `<a:${name}:${id}>`;
    const gift = emoji('1575591241557479434', '2755presentbox');
    const coins = emoji('1553716009456898098', 'ManyMerits');
    const coin = emoji('1553709164012900404', 'MeritCoins');

    return new EmbedBuilder()
        .setColor(0x9b59b6)
        .setTitle('✦ HEALTHSCIENCEGUILD REWARD SHOP ✦')
        .addFields(
            {
                name: gift + ' Rewards',
                value: rewards.map(([id, label]) => compactLabels[id] ?? label).join('\n'),
                inline: true,
            },
            {
                name: coins + ' Merit Coin Cost',
                value: rewards.map(([, , price]) => coin + ' ' + formatCoins.format(price)).join('\n'),
                inline: true,
            },
        );
}

export async function redeemStudyRole(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    if (interaction.channelId !== REWARD_SHOP_CHANNEL_ID || !interaction.guild) {
        return interaction.editReply('Open the HSG Reward Shop in <#' + REWARD_SHOP_CHANNEL_ID + '>.');
    }

    const { guild, user } = interaction;
    const args = [guild.id, user.id, STUDY_ROLE_COST];
    let db;
    let granted = false;

    try {
        const role = await guild.roles.fetch(STUDY_ROLE_ID);
        if (!role?.editable) {
            return await interaction.editReply('The bot cannot assign this role right now. Your Merit Coins were not charged.');
        }

        db = await pgDb.pool.connect();
        await db.query('BEGIN');
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
            `reward-shop:${guild.id}:${user.id}:${STUDY_ROLE_ID}`,
        ]);

        const member = await guild.members.fetch({ user: user.id, force: true });
        if (member.roles.cache.has(STUDY_ROLE_ID)) {
            await db.query('ROLLBACK');
            return await interaction.editReply(`You already have **${STUDY_ROLE_NAME}**.`);
        }

        const result = await db.query(
            MERIT_REDEMPTION_DEBIT_SQL,
            args,
        );

        if (!result.rowCount) {
            await db.query('ROLLBACK');
            return await interaction.editReply(`You need **${formatCoins.format(STUDY_ROLE_COST)} Merit Coins** to redeem this role.`);
        }

        await member.roles.add(role, 'HSG Reward Shop redemption');
        granted = true;
        await db.query('COMMIT');
    } catch (error) {
        if (db) await db.query('ROLLBACK').catch(rollbackError => {
            logger.error('HSG study role redemption rollback failed', rollbackError);
        });
        logger.error('HSG study role redemption failed', {
            guildId: guild.id, userId: user.id, roleGranted: granted, error,
        });
        return interaction.editReply('The redemption could not be confirmed. Check your roles and Merit Coin balance before retrying.');
    } finally {
        db?.release();
    }

    return interaction.editReply(`You redeemed **${STUDY_ROLE_NAME}** for **${formatCoins.format(STUDY_ROLE_COST)} Merit Coins**. Your role has been added.`);
}

export async function confirmColorPass(interaction, [buyerId, confirmationId]) {
    await interaction.deferUpdate();
    if (interaction.channelId !== REWARD_SHOP_CHANNEL_ID || !interaction.guild ||
        buyerId !== interaction.user.id || !/^\d{17,20}$/.test(confirmationId ?? '')) {
        return interaction.editReply({ content: 'Open the HSG Reward Shop to redeem your own pass.', components: [] });
    }

    const palette = await getColorPalette(interaction.guild);
    if (!palette.length) {
        return interaction.editReply({ content: 'Color roles are currently unavailable. Your Merit Coins were not charged.', components: [] });
    }

    const expiresAt = await redeemColorPass(interaction.guild.id, buyerId, confirmationId);
    const content = expiresAt
        ? `Your **Role Color Pass** is active until <t:${Math.floor(expiresAt.getTime() / 1000)}:f>. Use **/color pick** to choose a color.`
        : `You need **${formatCoins.format(COLOR_PASS_COST)} Merit Coins** to redeem this pass.`;
    return interaction.editReply({ content, components: [] });
}

export async function confirmLessonFreeze(interaction, client, [buyerId, rawDeadline]) {
    await interaction.deferUpdate();
    const missedDeadline = Number(rawDeadline);
    if (interaction.channelId !== REWARD_SHOP_CHANNEL_ID || !interaction.guildId ||
        buyerId !== interaction.user.id || !Number.isSafeInteger(missedDeadline) || missedDeadline <= 0) {
        return interaction.editReply({ content: 'Open the HSG Reward Shop to redeem your own freeze.', components: [] });
    }
    const result = await redeemLessonFreeze(client, interaction.guildId, buyerId, missedDeadline);
    const messages = {
        insufficient: `You need **${formatCoins.format(STREAK_FREEZE_COST)} Merit Coins** to redeem this freeze.`,
        closed: 'The 48-hour recovery window has closed. Complete a qualifying **/test** lesson and choose **Restart at day 1**.',
        restored: `Your **${result.current}-day streak** is saved. Earn your next streak day before <t:${Math.floor(result.deadline / 1000)}:f>. If you already finished a qualifying lesson, return to that study result and select **Apply lesson**.`,
    };
    return interaction.editReply({
        content: messages[result.status] ?? 'This confirmation is no longer valid. Open the reward shop to check your current streak.',
        components: [],
    });
}

async function offerLessonFreeze(interaction, client, label, price) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const recovery = await getLessonRecovery(client, interaction.user.id);
    if (recovery.status !== 'recoverable') {
        const content = recovery.status === 'closed'
            ? 'The 48-hour recovery window has closed. Complete a qualifying **/test** lesson and choose **Restart at day 1**.'
            : 'A Study Streak Freeze is available for 48 hours after you miss an existing streak deadline.';
        return interaction.editReply(content);
    }

    return interaction.editReply({
        content: `Restore your **${recovery.current}-day streak** with **${label}** for **${formatCoins.format(price)} Merit Coins**? Redeem before <t:${Math.floor(recovery.recoveryEndsAt / 1000)}:f>.`,
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`${FREEZE_CONFIRM_ID}:${interaction.user.id}:${recovery.missedDeadline}`)
                .setLabel('Confirm redemption')
                .setStyle(ButtonStyle.Success),
        )],
    });
}

export async function confirmBonusLfgPost(interaction, client, [buyerId, confirmationId]) {
    await interaction.deferUpdate();
    if (interaction.channelId !== REWARD_SHOP_CHANNEL_ID || !interaction.guildId ||
        buyerId !== interaction.user.id || !/^\d{17,20}$/.test(confirmationId ?? '')) {
        return interaction.editReply({ content: 'Open the HSG Reward Shop to redeem your own bonus post.', components: [] });
    }
    if (isLfgSponsor(interaction)) {
        return interaction.editReply({ content: 'Sponsors already have unlimited LFG posts.', components: [] });
    }
    const status = await redeemBonusLfgPost(client, interaction.guildId, buyerId, confirmationId);
    const messages = {
        redeemed: `One **Bonus /lfg Post** is ready. Use **/lfg** in <#${LFG_CHANNEL_ID}>. Your bonus is used when a post publishes after you’ve used all your free posts.`,
        used: 'You already used the bonus post from this redemption.',
        'free-available': 'You still have a free LFG post available. No Merit Coins were charged.',
        insufficient: `You need **${formatCoins.format(BONUS_LFG_COST)} Merit Coins** to redeem a bonus post.`,
    };
    return interaction.editReply({ content: messages[status], components: [] });
}

export async function selectReward(interaction, client) {
    const reward = rewards.find(([id]) => id === interaction.values[0]);
    if (interaction.channelId !== REWARD_SHOP_CHANNEL_ID || !reward) {
        return interaction.reply({ content: 'Open the HSG Reward Shop to choose a reward.', flags: MessageFlags.Ephemeral });
    }

    const [id, label, price] = reward;
    if (id === 'freeze') return offerLessonFreeze(interaction, client, label, price);
    if (id === 'lfg' && isLfgSponsor(interaction)) {
        return interaction.reply({ content: 'Sponsors already have unlimited LFG posts.', flags: MessageFlags.Ephemeral });
    }
    if (!['study-role', 'color', 'lfg'].includes(id)) {
        return interaction.reply({ content: `**${label}** is coming soon. No Merit Coins were charged.`, flags: MessageFlags.Ephemeral });
    }

    const confirmationIds = {
        color: `${COLOR_CONFIRM_ID}:${interaction.user.id}:${interaction.id}`,
        lfg: `${LFG_CONFIRM_ID}:${interaction.user.id}:${interaction.id}`,
        'study-role': 'hsg_reward_shop_role',
    };
    return interaction.reply({
        content: `Redeem **${label}** for **${formatCoins.format(price)} Merit Coins**?` +
            (id === 'color' ? ' If you already have an active pass, this adds 30 days.' : ''),
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder()
.setCustomId(confirmationIds[id])
                .setLabel('Confirm redemption')
                .setStyle(ButtonStyle.Success),
        )],
        flags: MessageFlags.Ephemeral,
    });
}

export default {
    slashOnly: true,
    guildOnly: true,
    data: new SlashCommandBuilder()
        .setName('reward-shop')
        .setDescription('Browse HealthScienceGuild rewards priced in Merit Coins.')
        .addBooleanOption(option => option
            .setName('redeem-study-role')
            .setDescription('Spend 200,000 Merit Coins to receive the Sun or Moon I Study role.')),

    async execute(interaction) {
        if (interaction.channelId !== REWARD_SHOP_CHANNEL_ID) {
            await interaction.reply({
                content: 'Open the HSG Reward Shop in <#' + REWARD_SHOP_CHANNEL_ID + '>.',
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        if (interaction.options.getBoolean('redeem-study-role')) {
            return redeemStudyRole(interaction);
        }

        const picker = new StringSelectMenuBuilder()
            .setCustomId(REWARD_PICKER_ID)
            .setPlaceholder('Choose a reward')
            .addOptions(rewards.map(([id, label, price]) => ({
                label,
                value: id,
                description: [
                    formatCoins.format(price) + ' Merit Coins',
                    ['study-role', 'color', 'freeze', 'lfg'].includes(id) ? null : 'Coming soon',
                    rewardDetails[id],
                ].filter(Boolean).join(' · '),
            })));

        await interaction.reply({
            embeds: [formatShop(interaction.guild)],
            components: [new ActionRowBuilder().addComponents(picker)],
        });
    },
};
