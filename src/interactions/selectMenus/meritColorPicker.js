import { COLOR_PICKER_ID } from '../../commands/Economy/color.js';
import { pickColor } from '../../services/rewardColorPassService.js';

const replies = {
    expired: 'Your Role Color Pass has expired. Redeem another in **/reward-shop**.',
    unavailable: 'This color is currently unavailable. Use **/color pick** to see the current palette.',
    selected: 'Your color role has been updated. Use **/color pick** any time to switch.',
};

export default {
    name: COLOR_PICKER_ID,

    async execute(interaction) {
        await interaction.deferUpdate();
        const result = await pickColor(interaction.guild, interaction.user.id, interaction.values[0]);
        return interaction.editReply({ content: replies[result], components: [] });
    },
};
