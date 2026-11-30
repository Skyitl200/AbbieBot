import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { requireLfgChannel } from '../../services/lfg/channelAccess.js';
import { buildLfgMenus } from '../../services/lfg/lfgCatalog.js';
import { getLfgAllowance, isLfgSponsor, lfgLimitMessage } from '../../services/lfg/postAllowance.js';

export default {
    slashOnly: true,
    data: new SlashCommandBuilder()
        .setName('lfg')
        .setDescription('Create a Looking For Group post'),
    category: 'LFG',

    async execute(interaction) {
        if (!interaction.inGuild()) {
            return interaction.reply({
                content: 'This command can only be used inside BiologyHQ.',
                flags: MessageFlags.Ephemeral,
            });
        }
        if (!await requireLfgChannel(interaction)) return;

        const sponsor = isLfgSponsor(interaction);
        let respond = payload => interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
        let status = '⭐ Sponsor · Unlimited posts';
        if (!sponsor) {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            respond = payload => interaction.editReply(payload);
            const allowance = await getLfgAllowance(interaction.client, interaction.guildId, interaction.user.id);
            if (!allowance.allowed) {
                return respond({
                    embeds: [new EmbedBuilder().setTitle('⏳ LFG Post Limit Reached')
                        .setDescription(lfgLimitMessage(allowance.resetAt))],
                });
            }
            status = allowance.bonus ? 'Your next published post will use one bonus post.' : 'LFG post started.';
        }

        return respond({
            embeds: [new EmbedBuilder().setTitle('🔎 Looking For Group')
                .setDescription(`${status}\n\n**Step 1:** Choose a subject OR a healthcare program below.`)],
            components: buildLfgMenus(interaction.user.id),
        });
    },
};
