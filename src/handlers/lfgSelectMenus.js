import { requireLfgChannel } from '../services/lfg/channelAccess.js';
import {
    ActionRowBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    StringSelectMenuBuilder,
    EmbedBuilder
} from 'discord.js';
import { publishWithLfgAllowance } from '../services/lfg/postAllowance.js';
import { buildLfgPost } from '../services/lfg/lfgPost.js';

import { logger } from '../utils/logger.js';

import {
    createLfgVoiceChannel
} from '../services/lfg/lfgService.js';

const LFG_SUBJECT_SELECT_PREFIX =
    'lfg_subject:';

const LFG_DESCRIPTION_MODAL_PREFIX =
    'lfg_description:';

const LFG_CAPACITY_SELECT_PREFIX =
    'lfg_capacity:';

import { SUBJECTS, PROGRAMS } from '../services/lfg/lfgCatalog.js';

/*
 * Temporarily stores LFG information
 * between the description modal and
 * capacity selection.
 *
 * userId -> {
 *     selectedSubject,
 *     description
 * }
 */
export const pendingLfgDescriptions =
    new Map();


/*
 * =========================================================
 * SUBJECT SELECT MENU
 * =========================================================
 */

export const lfgSubjectSelectMenu = {

    name: 'lfg_subject',

    async execute(interaction) {

        try {

            if (!await requireLfgChannel(interaction)) return;

const selectedSubject =
    interaction.values[0];

const subject =
    SUBJECTS[selectedSubject];

                /*
 * If the user selected Program,
 * show the Healthcare Program dropdown.
 */
if (selectedSubject === 'program') {

    const programMenu =
        new StringSelectMenuBuilder()
            .setCustomId(
                `lfg_program:${interaction.user.id}`
            )
            .setPlaceholder(
                'Healthcare Program'
            )
            .addOptions(
                Object.entries(PROGRAMS).map(
                    ([value, program]) => ({
                        label: program.label,
                        value,
                        emoji: program.emoji
                    })
                )
            );

    const programRow =
        new ActionRowBuilder()
            .addComponents(
                programMenu
            );

    return interaction.update({
        content:
            '🎓 **Healthcare Program**',
        components: [
            programRow
        ]
    });
}

            if (!subject) {

                return interaction.reply({
                    content:
                        '❌ Invalid LFG subject.',
                    ephemeral: true
                });

            }

            /*
             * Create the description modal.
             *
             * Custom ID:
             *
             * lfg_description:USER_ID:SUBJECT
             */
   const modal =
    new ModalBuilder()
        .setCustomId(
            `${LFG_DESCRIPTION_MODAL_PREFIX}${interaction.user.id}:${selectedSubject}`
        )
        .setTitle(
            `${subject.label} - LFG`
        );

            const descriptionInput =
                new TextInputBuilder()
                    .setCustomId(
                        'lfg-description'
                    )
                    .setLabel(
                        'What are you looking for?'
                    )
                    .setPlaceholder(
                        'Example: Studying the cardiovascular system for tomorrow\'s exam...'
                    )
                    .setStyle(
                        TextInputStyle.Paragraph
                    )
                    .setRequired(true)
                    .setMinLength(1)
                    .setMaxLength(500);

            const row =
                new ActionRowBuilder()
                    .addComponents(
                        descriptionInput
                    );

            modal.addComponents(
                row
            );

            await interaction.showModal(
                modal
            );

        } catch (error) {

            logger.error(
                'LFG subject select error:',
                error
            );

            if (
                !interaction.replied &&
                !interaction.deferred
            ) {

                await interaction.reply({
                    content:
                        '❌ Something went wrong while setting up your LFG.',
                    ephemeral: true
                });

            }

        }

    }

};


/*
 * =========================================================
 * CAPACITY SELECT MENU
 * =========================================================
 *
 * User chooses:
 *
 * 2 people
 * 3 people
 * 4 people
 * 5 people
 *
 * Then the existing Study Room is registered
 * as the LFG and its capacity is updated.
 */
/*
 * =========================================================
 * HEALTHCARE PROGRAM SELECT MENU
 * =========================================================
 */

export const lfgProgramSelectMenu = {

    name: 'lfg_program',

    async execute(interaction) {

        try {

            if (!await requireLfgChannel(interaction)) return;

            /*
             * Custom ID:
             *
             * lfg_program:USER_ID
             */

            const parts =
                interaction.customId.split(':');

            const creatorId =
                parts[1];

            const selectedProgram =
                interaction.values[0];

            /*
             * Validate creator.
             */
            if (
                !creatorId ||
                creatorId !== interaction.user.id
            ) {
                return interaction.reply({
                    content:
                        '❌ This Healthcare Program selection belongs to someone else.',
                    ephemeral: true
                });
            }

            /*
             * Validate program.
             */
            const program =
                PROGRAMS[selectedProgram];

            if (!program) {
                return interaction.reply({
                    content:
                        '❌ Invalid Healthcare Program.',
                    ephemeral: true
                });
            }

            /*
             * Create the description modal.
             *
             * Custom ID:
             *
             * lfg_description:USER_ID:PROGRAM:PROGRAM_VALUE
             */

            const modal =
                new ModalBuilder()
                    .setCustomId(
                        `${LFG_DESCRIPTION_MODAL_PREFIX}${interaction.user.id}:program:${selectedProgram}`
                    )
                    .setTitle(
                        `${program.label} — LFG`.slice(0, 45)
                    );

            const descriptionInput =
                new TextInputBuilder()
                    .setCustomId(
                        'lfg-description'
                    )
                    .setLabel(
                        'What are you looking for?'
                    )
                    .setPlaceholder(
                        'Example: Looking for classmates to study with...'
                    )
                    .setStyle(
                        TextInputStyle.Paragraph
                    )
                    .setRequired(true)
                    .setMinLength(1)
                    .setMaxLength(500);

            const row =
                new ActionRowBuilder()
                    .addComponents(
                        descriptionInput
                    );

            modal.addComponents(
                row
            );

            await interaction.showModal(
                modal
            );

        } catch (error) {

            logger.error(
                'LFG program select error:',
                error
            );

            if (
                !interaction.replied &&
                !interaction.deferred
            ) {
                await interaction.reply({
                    content:
                        '❌ Something went wrong while setting up your Healthcare Program LFG.',
                    ephemeral: true
                });
            }
        }
    }
};
export const lfgCapacitySelectMenu = {
    name: 'lfg_capacity',

    async execute(interaction, client = interaction.client) {
        if (!await requireLfgChannel(interaction)) return;

        const [, creatorId, setupId] = interaction.customId.split(':');
        if (creatorId !== interaction.user.id) {
            return interaction.reply({ content: 'This LFG belongs to someone else.', ephemeral: true });
        }

        const capacity = Number(interaction.values[0]);
        if (![2, 3, 4, 5].includes(capacity)) {
            return interaction.reply({ content: 'Invalid Study Room capacity.', ephemeral: true });
        }

        const pending = pendingLfgDescriptions.get(creatorId);
        if (!setupId || !pending || pending.id !== setupId) {
            return interaction.reply({ content: 'This LFG setup has expired. Use /lfg to start again.', ephemeral: true });
        }
        if (pending.publishing) {
            return interaction.reply({ content: 'This LFG post is already being published.', ephemeral: true });
        }

        const subject = SUBJECTS[pending.selectedSubject];
        if (!subject) {
            pendingLfgDescriptions.delete(creatorId);
            return interaction.reply({ content: 'The selected LFG subject is no longer valid.', ephemeral: true });
        }

        pending.publishing = true;
        let failureMessage = 'Something went wrong while publishing your LFG. Please try again.';
        try {
            await interaction.deferUpdate();
            const result = await publishWithLfgAllowance(interaction, client, async () => {
                const voice = await createLfgVoiceChannel(interaction, subject.label, capacity);
                if (!voice.success) {
                    failureMessage = voice.error || 'I could not create your LFG.';
                    throw new Error(failureMessage);
                }

                let invite;
                try {
                    invite = await voice.channel.createInvite({
                        maxAge: 0, maxUses: 0, unique: true,
                        reason: `LFG Study Room created by ${interaction.user.tag}`,
                    });
                } catch (error) {
                    failureMessage = 'I could not create the voice invite. Please check that the bot has Create Invite permission.';
                    throw error;
                }

                const program = pending.selectedProgram ? PROGRAMS[pending.selectedProgram] : null;
                await interaction.channel.send({
                    ...buildLfgPost({
                        hostName: interaction.member.displayName,
                        hostAvatar: interaction.user.displayAvatarURL(),
                        subject: program || subject,
                        description: pending.description,
                        capacity,
                        channel: voice.channel,
                        inviteUrl: invite.url,
                    }),
                    nonce: pending.id,
                    enforceNonce: true,
                });
                return { posted: true };
            });
            if (!result.posted) return await interaction.followUp({ content: result.error, ephemeral: true });

            if (pendingLfgDescriptions.get(creatorId) === pending) pendingLfgDescriptions.delete(creatorId);
            await interaction.deleteReply().catch(error => logger.warn('Could not dismiss completed LFG setup:', error));
        } catch (error) {
            logger.error('LFG capacity select error:', error);
            const reply = { content: failureMessage, ephemeral: true };
            if (interaction.deferred || interaction.replied) await interaction.followUp(reply);
            else await interaction.reply(reply);
        } finally {
            pending.publishing = false;
        }
    },
};

/*
 * =========================================================
 * EXPORTS
 * =========================================================
 */

export {
    LFG_SUBJECT_SELECT_PREFIX,
    LFG_DESCRIPTION_MODAL_PREFIX,
    LFG_CAPACITY_SELECT_PREFIX,
    SUBJECTS,
    PROGRAMS
};
