import { ActionRowBuilder, MessageFlags, SlashCommandBuilder, StringSelectMenuBuilder } from 'discord.js';
import { getColorPalette, hasActiveColorPass } from '../../services/rewardColorPassService.js';

export const COLOR_PICKER_ID = 'merit_color_pick';

export default {
    slashOnly: true,
    guildOnly: true,
    data: new SlashCommandBuilder()
        .setName('color')
        .setDescription('Manage your Merit Rewards display-name color.')
        .addSubcommand(command => command
            .setName('pick')
            .setDescription('Choose a color with an active Role Color Pass.')),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        if (!await hasActiveColorPass(interaction.guildId, interaction.user.id)) {
            return interaction.editReply('Redeem a **Role Color Pass** in **/reward-shop** to choose a color.');
        }

        const palette = await getColorPalette(interaction.guild);
        if (!palette.length) return interaction.editReply('Color roles are currently unavailable.');

        const picker = new StringSelectMenuBuilder()
            .setCustomId(COLOR_PICKER_ID)
            .setPlaceholder('Choose your display-name color')
            .addOptions(palette.map(role => ({ label: role.name, value: role.id })));
        return interaction.editReply({
            content: 'Choose your display-name color.',
            components: [new ActionRowBuilder().addComponents(picker)],
        });
    },
};
