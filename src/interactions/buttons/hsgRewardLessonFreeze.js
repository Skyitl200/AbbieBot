import { confirmLessonFreeze, FREEZE_CONFIRM_ID } from '../../commands/Economy/reward-shop.js';

export default {
    name: FREEZE_CONFIRM_ID,
    execute: confirmLessonFreeze,
};
