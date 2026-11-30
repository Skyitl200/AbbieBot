import { randomInt } from 'node:crypto';
import { pgConfig } from '../config/database/postgres.js';

export const REWARD_SHOP_CHANNEL_ID = '1551092723698770062';

export const MERIT_REDEMPTION_DEBIT_SQL = `UPDATE ${pgConfig.tables.economy}
    SET balance = balance - $3,
        data = jsonb_set(
            COALESCE(NULLIF(data, '{}'::jsonb), jsonb_build_object('bank', bank)),
            '{wallet}', to_jsonb(balance - $3)
        ),
        updated_at = CURRENT_TIMESTAMP
    WHERE guild_id = $1 AND user_id = $2 AND balance >= $3
    RETURNING balance`;

// Each extra coin increases the weight: 5 has weight 1, 30 has weight 26.
// Total weight 351; mean payout is 21.67 coins.
export function rollMeritReward(rng = randomInt) {
    let roll = rng(351);
    for (let amount = 5; amount <= 30; amount++) {
        roll -= amount - 4;
        if (roll < 0) return amount;
    }
    throw new Error('Invalid Merit Coin random roll');
}
