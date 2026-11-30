import { COLOR_CONFIRM_ID, confirmColorPass } from '../../commands/Economy/reward-shop.js';

export default {
    name: COLOR_CONFIRM_ID,
    execute: (interaction, _client, args) => confirmColorPass(interaction, args),
};
