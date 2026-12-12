import { labDetailsMask } from './labDetails.js';
import { activeMuscleFunctions, configureMuscleFunctions, gradeMuscleAnswer, muscleFunctionButton, muscleFunctionPanel, getMuscleFunctionPreferences, setMuscleFunctionPreference, getMuscleFunctionMode, setMuscleFunctionMode } from './muscleFunctions.js';
import { addLessonStreakArtwork, prepareLessonStreakArtwork, scheduleStreakArtworkRemoval } from './lessonStreakArtwork.js';
import { updateLessonStreak, acceptLessonChallenge, LESSON_CHALLENGES, LESSON_FIRE_EMOJI } from './lessonStreaks.js';
import { creditTestQuestion } from '../studyTime/tracking.js';
import { getQuestionPreferences, setQuestionEnabled, enabledQuestions } from './questionPreferences.js';
import { preferencesButton, questionToggleButton, preferenceList } from './questionPreferenceUi.js';
import { createQuestionSelection, getQuestionSelection, configureButton, selectionMessage } from './questionSelection.js';
import { questionReportModal, submitQuestionReport } from './reports.js';
import { displayedQuestionPrompt } from './prompts.js';
import { announceCrateDrop } from '../discovery/announcements.js';
import { cacheFoundNotice } from '../discovery/catalog.js';
import { LAB_CATEGORIES, labCategoryMessage, labModelsMessage, labModeMessage, labQuestions, labSetForSelection } from './labModels.js';
import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags,
    ModalBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle,
} from 'discord.js';
import { imageForQuestion, addLectureImage, lecturePreview } from './images.js';
import { STUDY_TOPICS, TOPIC_BY_ID } from './topics.js';
import { STUDY_CLASSES, CLASS_BY_ID, loadClassCategories, loadClassQuestions, loadClassQuestionPool } from './catalog.js';
import { settleStudyReward, COIN_EMOJI, BALANCE_EMOJI } from './rewards.js';
import { answerText, loadQuestionBanks, selectQuestions } from './questions.js';
import {
    createStudySession, getStudySession, checkStudyAction, chooseOrderItem,
    undoOrderItem, submitStudyAnswer, nextStudyQuestion, skipStudyQuestion, resetMuscleChoices,
} from './sessions.js';

// Standalone authored-bank previews can run without a bot database; deployed clients
// always have a database wrapper and must load their persisted preferences.
const preferencesFor = (client, guildId, userId) => client?.db ? getQuestionPreferences(client, guildId, userId) : Promise.resolve({});
const enabledBanks = (banks, disabled) => new Map([...banks].map(([id, questions]) => [id, enabledQuestions(questions, disabled)]));

const TYPE_LABELS = {
    multiple_choice: 'Multiple choice', fill_blank: 'Fill in the blank',
    ordering: 'Put in the correct order',
};
const row = (...components) => new ActionRowBuilder().addComponents(...components);
const button = (id, label, style = ButtonStyle.Primary) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const actionId = (session, action) => `study:${action}:${session.userId}:${session.id}:${session.index}:${session.revision}`;

export function classMessage(ownerId) {
    const menu = new StringSelectMenuBuilder().setCustomId(`study:class:${ownerId}`)
        .setPlaceholder('Choose your class...').addOptions(STUDY_CLASSES.map(course => ({
            label: course.label, value: course.id, emoji: course.emoji,
            description: course.description || `Choose a ${course.label} category`,
        })));
    return { content: '', embeds: [new EmbedBuilder().setTitle('📚 Study Classes')
        .setDescription(`Choose your class, then a category and session length. Correct answers earn ${COIN_EMOJI} **5–30 Merit Coins**, with higher amounts more likely.\n\n${LESSON_FIRE_EMOJI} **Lesson streaks:** answer every question in a full lab set, or answer 25 lecture questions in one session. Skips do not count. Earn one streak day per Eastern date; renew before the 24-hour deadline. Daily bonus: ${COIN_EMOJI} **50 + your streak day** Merit Coins. Optional 25- and 50-day challenges offer extra bonuses.`)], components: [row(menu), row(preferencesButton(ownerId))] };
}

export function classCategoriesMessage(ownerId, classId, categories, requestedPage = 0) {
    const course = CLASS_BY_ID.get(classId);
    const maxPage = Math.max(0, Math.ceil(categories.length / 23) - 1);
    const page = Math.min(maxPage, Math.max(0, Number.isInteger(requestedPage) ? requestedPage : 0));
    const total = categories.reduce((sum, item) => sum + item.count, 0);
    const components = [];
    if (categories.length) {
        components.push(row(new StringSelectMenuBuilder().setCustomId(`study:category:${ownerId}:${classId}`)
            .setPlaceholder('Choose a category...').addOptions(
                { label: `Random ${course.label}`.slice(0, 100), value: 'random', emoji: '🎲', description: `${total} questions available` },
                ...categories.slice(page * 23, (page + 1) * 23).map(category => ({ label: category.label.slice(0, 100), value: category.token, emoji: course.emoji, description: `${category.count} questions available` })),
            )));
    }
    components.push(row(
        button(`study:classes:${ownerId}`, '📚 Classes', ButtonStyle.Secondary),
        ...(page ? [button(`study:classpage:${ownerId}:${classId}:${page - 1}`, '⬅️ Previous categories', ButtonStyle.Secondary)] : []),
        ...(page < maxPage ? [button(`study:classpage:${ownerId}:${classId}:${page + 1}`, '➡️ More categories', ButtonStyle.Secondary)] : []),
    ));
    return { content: '', embeds: [new EmbedBuilder().setTitle(`${course.emoji} ${course.label}`)
        .setDescription(categories.length ? `Choose a category or mixed practice. Page ${page + 1} of ${maxPage + 1}.` : 'No saved questions are available for this class yet. Choose another class to study.')], components };
}

const LENGTHS = [
    [1, '1️⃣', 'Quick practice question'], [5, '5️⃣', 'Short practice session'],
    [20, '📝', 'Full study session'], [50, '🔥', 'Challenge yourself'],
    [150, '💪', 'Advanced practice session'], [600, '🏆', 'Complete question bank challenge'],
];
export function countMessage(ownerId, title, available, customId) {
    if (!available) return { content: '', embeds: [new EmbedBuilder().setTitle(`📚 ${title}`).setDescription('No enabled questions are available here. Turn questions back on or choose another topic.')], components: [row(configureButton(ownerId, customId), preferencesButton(ownerId)), row(button(`study:classes:${ownerId}`, '📚 Classes', ButtonStyle.Secondary))] };
    const menu = new StringSelectMenuBuilder().setCustomId(customId).setPlaceholder('Choose number of questions...')
        .addOptions(LENGTHS.filter(([count]) => count <= available).map(([count, emoji, description]) => ({
            label: `${count} ${count === 1 ? 'Question' : 'Questions'}`, value: String(count), emoji, description,
        })));
    return { content: '', embeds: [new EmbedBuilder().setTitle(`📚 ${title}`).setDescription(`${available} questions available. How many would you like to do?`)],
        components: [row(menu), row(button(`study:classes:${ownerId}`, '📚 Classes', ButtonStyle.Secondary), configureButton(ownerId, customId))] };
}

export function topicMessage(ownerId, banks) {
    const menu = new StringSelectMenuBuilder().setCustomId(`study:topic:${ownerId}`)
        .setPlaceholder('Choose a study topic').addOptions(
            { label: 'Random A&P', value: 'random', emoji: '🎲', description: 'Mix topics for a varied study session' },
            ...STUDY_TOPICS.map(topic => ({ label: topic.label, value: topic.id, emoji: topic.emoji,
                description: banks.get(topic.id)?.length ? topic.description : 'Question bank being prepared' })),
        );
    return { content: '', embeds: [new EmbedBuilder().setTitle('🫀 Anatomy and Physiology Lecture')
        .setDescription('Choose a topic, then the number of questions. Practice includes multiple choice, fill in the blank, and ordering.')], components: [row(menu), row(button(`study:classes:${ownerId}`, '📚 Classes', ButtonStyle.Secondary))] };
}

export function questionMessage(session) {
    const q = session.questions[session.index];
    const prompt = displayedQuestionPrompt(q);
    let description = q.labModelId && !q.requiresModelImage ? `**Model: ${q.modelName}**\n\n${prompt}` : prompt;
    const components = [];
    if (q.pairedMuscle) {
        const count = activeMuscleFunctions(q).length;
        description = count ? 'Answer both boxes. Both must be correct to earn the question reward.' : 'Identification-only practice. Function questions are OFF for you.';
        if (q.type === 'fill_blank') {
            if (count) description += `\nGive ${count} enabled function${count === 1 ? '' : 's'}, one per line.`;
            components.push(row(button(actionId(session, 'blank'), count ? 'Enter muscle + functions' : 'Enter muscle name')));
        } else {
            description += '\n\n**1. What is this muscle?**\n' + session.displayOrder.map((value, i) => `**${String.fromCharCode(65 + i)}.** ${q.options[value]}`).join('\n');
            if (count) description += `\n\n**2. What ${count === 1 ? 'is its function' : 'are its functions'}?**\n` + session.functionDisplayOrder.map((value, i) => `**${String.fromCharCode(65 + i)}.** ${q.functionOptions[value]}`).join('\n');
            components.push(row(...session.displayOrder.map((value, i) => button(`${actionId(session, 'musclenamechoice')}:${value}`, `Muscle ${String.fromCharCode(65 + i)}`, session.muscleNameChoice === value ? ButtonStyle.Success : ButtonStyle.Secondary))));
            if (count) components.push(row(...session.functionDisplayOrder.map((value, i) => button(`${actionId(session, 'muscleactionchoice')}:${value}`, `Function ${String.fromCharCode(65 + i)}`, session.muscleFunctionChoice === value ? ButtonStyle.Success : ButtonStyle.Secondary))));
            components.push(row(button(actionId(session, 'musclesubmit'), count ? 'Submit both answers' : 'Submit answer').setDisabled(session.muscleNameChoice === null || (count > 0 && session.muscleFunctionChoice === null))));
        }
    } else if (q.type === 'fill_blank') {
        description += q.labModelId ? '\n\nSelect **Enter answer** to type your answer.' : '\n\nSelect **Enter answer** to type the missing term.';
        components.push(row(button(actionId(session, 'blank'), 'Enter answer')));
    } else {
        description += '\n\n' + session.displayOrder.map((value, i) => `**${String.fromCharCode(65 + i)}.** ${q.options[value]}`).join('\n');
        if (q.type === 'multiple_choice') {
            const buttons = session.displayOrder.map((value, i) => button(`${actionId(session, 'choice')}:${value}`, String.fromCharCode(65 + i)));
            for (let i = 0; i < buttons.length; i += 5) components.push(row(...buttons.slice(i, i + 5)));
        } else {
            description += '\n\nChoose items **one at a time** in the requested order. You can undo a choice before submitting.';
            if (session.order.length) description += '\n\n**Your order:** ' + session.order.map(value => String.fromCharCode(65 + session.displayOrder.indexOf(value))).join(' → ');
            const remaining = session.displayOrder.filter(value => !session.order.includes(value));
            if (remaining.length) components.push(row(new StringSelectMenuBuilder().setCustomId(actionId(session, 'order'))
                .setPlaceholder(`Choose item ${session.order.length + 1}`).addOptions(remaining.map(value => ({
                    label: `${String.fromCharCode(65 + session.displayOrder.indexOf(value))}. ${q.options[value]}`.slice(0, 100), value: String(value),
                })))));
            if (session.order.length) components.push(row(
                button(actionId(session, 'undo'), 'Undo last choice', ButtonStyle.Secondary),
                ...(remaining.length ? [] : [button(actionId(session, 'ordered'), 'Submit order')]),
            ));
        }
    }
    components.push(row(
        button(actionId(session, 'skip'), 'Skip', ButtonStyle.Secondary),
        button(actionId(session, 'report'), 'Report', ButtonStyle.Secondary),
        questionToggleButton(session),
        ...(q.pairedMuscle ? [muscleFunctionButton(session)] : []),
    ));
    const label = session.topicLabel || TOPIC_BY_ID.get(session.topicId)?.label || 'Random A&P';
    return addLectureImage({ content: '', embeds: [new EmbedBuilder().setTitle(`Question ${session.index + 1} of ${session.questions.length}`)
        .setDescription(description).addFields(...(q.pairedMuscle && q.type === 'fill_blank' ? [{ name: '1. What is this muscle?', value: 'Enter the muscle name in the first answer box.' }, ...(activeMuscleFunctions(q).length ? [{ name: '2. What is its function or functions?', value: `Give ${activeMuscleFunctions(q).length} enabled function(s) in the second answer box.` }] : [])] : [])).setFooter({ text: `${label} • ${TYPE_LABELS[q.type]} • ${q.difficulty}` })], components }, q);
}

export function resultMessage(session, correct) {
    const q = session.questions[session.index];
    const finished = session.index + 1 === session.questions.length;
    const reward = session.reward;
    const totalEarned = session.moneyEarned + (session.lessonStreak?.bonus || 0);
    let description;
    if (reward?.status === 'saved') {
        description = `${COIN_EMOJI} ${correct ? `You earned **+${reward.amount} Merit Coins**!` : 'No Merit Coins earned for this answer.'}\n${BALANCE_EMOJI} New Balance: **${reward.balance.toLocaleString()} Merit Coins**`;
    } else {
        description = correct ? 'Your answer is correct. The coin award could not be confirmed. Select **Retry coins** to check and save it.' : 'No Merit Coins earned for this answer. Your wallet balance is currently unavailable.';
        if (!session.guildId) description = 'Merit Coins are available when studying in a server.';
    }
    if (reward?.status === 'saved' && reward.cacheDrop) description += `\n\n${cacheFoundNotice()}`;
    const embed = new EmbedBuilder().setTitle(correct ? 'Correct! ✅' : 'Incorrect ❌').setDescription(description)
        .setColor(correct ? 0x22aa55 : 0xdd5555)
        .addFields(
            { name: 'Correct Answer', value: answerText(q).slice(0, 1024) },
            { name: 'Explanation', value: q.explanation.slice(0, 1024) },
            { name: 'Quiz Progress', value: `Question **${session.index + 1} / ${session.questions.length}**\nCorrect: **${session.score}**\nIncorrect: **${session.index + 1 - session.score - (session.skipped || 0)}**\nSkipped: **${session.skipped || 0}**\n${COIN_EMOJI} Merit Coins Earned So Far: **${totalEarned} Merit Coins**` },
        );
    if (session.muscleFeedback) embed.addFields({ name: 'Muscle name', value: session.muscleFeedback.muscle ? '✅ Correct' : '❌ Incorrect' }, { name: 'Functions', value: !activeMuscleFunctions(q).length ? 'Not required — identification only' : session.muscleFeedback.functions ? '✅ Correct' : '❌ Incorrect or missing an enabled function' });
    const unpaid = correct && reward?.status !== 'saved' && Boolean(session.guildId);
    const attempted = session.questions.length - (session.skipped || 0);
    if (finished && !unpaid) embed.addFields({ name: '🏆 Test Complete', value: `Score: **${session.score}/${attempted} (${attempted ? Math.round(session.score / attempted * 100) : 0}%)**\n${COIN_EMOJI} Total Merit Coins Earned: **${totalEarned} Merit Coins**\nUse /test to study again.` });
    if (session.lessonStreak) {
        const streak = session.lessonStreak;
        embed.addFields({ name: `${LESSON_FIRE_EMOJI} Lesson streak`, value: `**${streak.current} day${streak.current === 1 ? '' : 's'}** · Best: **${streak.longest}**\n${streak.deadline <= Date.now() ? 'Your streak expired. A qualifying lesson on the next Eastern date starts a new streak.' : `${streak.credited ? 'Lesson credited.' : 'Already credited today (Eastern time).'} Next deadline: <t:${Math.floor(streak.deadline / 1000)}:f>.\nComplete a qualifying lesson on the next Eastern date before this deadline. A DM reminder is sent two hours before expiry; enable server DMs to receive it.`}` });
        const activeChallenges = LESSON_CHALLENGES.filter(c => streak.challenges?.[c.days]?.accepted && !streak.challenges[c.days].claimed);
        if (activeChallenges.length) embed.addFields({ name: 'Accepted streak challenges', value: activeChallenges.map(c => `${streak.current}/${c.days} days · ${COIN_EMOJI} +${c.bonus} Merit Coins on completion`).join('\n') });
        if (streak.bonus) embed.addFields({ name: 'Lesson streak reward', value: `${COIN_EMOJI} +**${streak.dailyBonus} Merit Coins** daily bonus saved${streak.completedChallenges.map(c => `\n${COIN_EMOJI} +**${c.bonus} Merit Coins** — ${c.days}-day challenge completed!`).join('')}` });
    } else if (session.lessonStreakError) embed.addFields({ name: 'Lesson streak', value: 'Your answer is saved, but streak credit could not be saved. Select **Retry streak**.' });
    const components = unpaid ? [row(button(actionId(session, 'reward'), '🪙 Retry coins'))]
        : finished ? [row(button(`study:classes:${session.userId}`, '📚 Choose another class', ButtonStyle.Secondary))]
        : [row(button(actionId(session, 'next'), '➡️ Next Question'))];
    const offers = session.guildId && session.lessonStreak ? LESSON_CHALLENGES.filter(c => c.days > session.lessonStreak.current && !session.lessonStreak.challenges?.[c.days]?.accepted) : [];
    if (offers.length) components.push(row(...offers.map(c => button(actionId(session, `challenge${c.days}`), `Accept ${c.days} days · +${c.bonus} Merit`, ButtonStyle.Secondary).setEmoji({ id: '1553709164012900404', name: 'MeritCoins', animated: true }))));
    if (session.lessonStreakError) components.push(row(button(actionId(session, 'streak'), 'Retry streak', ButtonStyle.Secondary)));
    components[0].addComponents(button(actionId(session, 'report'), 'Report', ButtonStyle.Secondary), questionToggleButton(session), preferencesButton(session.userId));
    if (q.pairedMuscle) components.push(row(muscleFunctionButton(session)));
    return addLessonStreakArtwork(addLectureImage({ content: '', embeds: [embed], components }, q), session);
}

async function editStudyReply(interaction, payload) {
    return interaction.editReply({ attachments: [], files: [], ...payload });
}

// Setup and feedback stay ephemeral; only question cards are published.
async function publishQuestion(interaction, session, client) {
    const current = session.questions[session.index];
    if (current.pairedMuscle) {
        session.questions[session.index] = configureMuscleFunctions(current, await getMuscleFunctionPreferences(client, session.guildId, session.userId, current));
        resetMuscleChoices(session);
    }
    // Remove the private setup/previous feedback instead of posting a notice for every question.
    if (interaction.deleteReply) await interaction.deleteReply().catch(error => {
        if (Number(error.code) !== 10008) throw error;
    });
    const message = await interaction.followUp({ ...questionMessage(session), flags: 0, allowedMentions: { parse: [] } });
    session.publicQuestionId = message.id;
}

async function showResult(interaction, session, correct, client) {
    await updateLessonStreak(session, client);
    await prepareLessonStreakArtwork(session);
    const result = resultMessage(session, correct);
    const hasCelebration = result.files?.some(file => file.name === 'lesson-streak-celebration.gif');
    if (!session.publicQuestionId) {
        const message = await editStudyReply(interaction, result);
        if (hasCelebration) scheduleStreakArtworkRemoval(interaction.webhook, message?.id);
        if (session.lessonStreak?.credited) { session.lessonStreakCelebrationShown = true; session.lessonStreakArtworkBuffer = null; }
        if (session.reward?.status === 'saved') await announceCrateDrop(interaction, session.userId, session.reward);
        return;
    }
    if (session.pairedAnswerMessageId) await interaction.webhook.editMessage(session.pairedAnswerMessageId, { components: [] });
    // Keep the question and image visible without publishing the student's answer or score.
    await interaction.webhook.editMessage(session.publicQuestionId, { components: [] });
    const message = await interaction.followUp({ ...result, flags: MessageFlags.Ephemeral });
    if (hasCelebration) scheduleStreakArtworkRemoval(interaction.webhook, message?.id);
    if (session.lessonStreak?.credited) { session.lessonStreakCelebrationShown = true; session.lessonStreakArtworkBuffer = null; }
    if (session.reward?.status === 'saved') await announceCrateDrop(interaction, session.userId, session.reward);
}

async function privateError(interaction, message) {
    const payload = { content: message, flags: MessageFlags.Ephemeral };
    if (interaction.deferred || interaction.replied) await interaction.followUp(payload);
    else await interaction.reply(payload);
}

export async function handleStudyInteraction(interaction, client, args) {
    try {
        const [action, ownerId, token, index, revision, choice] = args;
        if (interaction.user.id !== ownerId) return await privateError(interaction, 'This study test belongs to another student. Use /test to start your own.');
        if (['configurelab', 'configurelecture', 'configurecourse'].includes(action)) {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            let questions, scope;
            if (action === 'configurelab') {
                const set = labSetForSelection(token);
                questions = labQuestions(token, 'multiple_choice', labDetailsMask(index));
                scope = { kind: 'lab', source: token, title: set.title, classId: 'ap_lab', itemLabel: set.category === 'bones' ? 'bones' : 'questions', detailsMask: labDetailsMask(index) };
            } else if (action === 'configurelecture') {
                if (token !== 'random' && !TOPIC_BY_ID.has(token)) throw new Error('Unknown study topic');
                const banks = await loadQuestionBanks();
                questions = token === 'random' ? [...banks.values()].flat() : banks.get(token);
                scope = { kind: 'lecture', source: token, title: TOPIC_BY_ID.get(token)?.label || 'Random A&P', classId: 'ap_lecture' };
            } else {
                questions = await loadClassQuestionPool(client, token, index);
                const categories = await loadClassCategories(client, token);
                scope = { kind: 'course', source: token, category: index, title: `${CLASS_BY_ID.get(token).label} • ${categories.find(c => c.token === index)?.label || 'Random'}`, classId: token };
            }
            const context = createQuestionSelection(interaction.guildId, ownerId, questions, scope);
            await editStudyReply(interaction, selectionMessage(context, await preferencesFor(client, interaction.guildId, ownerId)));
            return;
        }
        if (['configpage', 'configselect', 'configreturn'].includes(action)) {
            const context = getQuestionSelection(token, interaction.guildId, ownerId);
            await interaction.deferUpdate();
            if (action === 'configselect') {
                const selected = [...new Set(interaction.values || [])];
                if (!selected.length || selected.length > 25) throw new Error('This question selection is invalid.');
                const changes = selected.map(value => {
                    const separator = value.indexOf('|');
                    const state = value.slice(0, separator), id = value.slice(separator + 1);
                    const question = context.questions.find(q => q.id === id);
                    if (!question || !['on', 'off'].includes(state)) throw new Error('This question selection is invalid.');
                    return { question, enabled: state === 'on' };
                });
                for (const change of changes) await setQuestionEnabled(client, interaction.guildId, ownerId, { ...change.question, classId: context.scope.classId }, change.enabled);
            }
            const disabled = await preferencesFor(client, interaction.guildId, ownerId);
            if (action === 'configreturn') {
                const scope = context.scope;
                if (scope.kind === 'lab') await editStudyReply(interaction, labModeMessage(ownerId, scope.source, scope.detailsMask));
                else await editStudyReply(interaction, countMessage(ownerId, scope.title, enabledQuestions(context.questions, disabled).length,
                    scope.kind === 'lecture' ? `study:count:${ownerId}:${scope.source}` : `study:coursecount:${ownerId}:${scope.source}:${scope.category}`));
            } else await editStudyReply(interaction, selectionMessage(context, disabled, Number(index) || 0, action === 'configselect' ? 'Your question choices have been saved.' : ''));
            return;
        }
        if (action === 'preferences' || action === 'preferencepage' || action === 'enablequestion') {
            if (action === 'preferences') await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            else await interaction.deferUpdate();
            if (action === 'enablequestion') {
                const selected = [...new Set(interaction.values || [])];
                if (!selected.length || selected.length > 25) throw new Error('This question selection is invalid.');
                for (const id of selected) await setQuestionEnabled(client, interaction.guildId, ownerId, { id }, true);
            }
            const disabled = await preferencesFor(client, interaction.guildId, ownerId);
            await editStudyReply(interaction, preferenceList(ownerId, disabled, Number(token) || 0,
                action === 'enablequestion' ? 'Selected questions are back on for your next quiz.' : ''));
            return;
        }
        if (action === 'prefquestion') {
            const session = getStudySession(interaction.guildId, ownerId, token);
            const position = Number(index);
            if (!session || !Number.isInteger(position) || position < 0 || position > session.index || !['on', 'off'].includes(choice)) throw new Error('This question preference control has expired. Start /test again.');
            const question = session.questions[position];
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const disabled = await setQuestionEnabled(client, interaction.guildId, ownerId, { ...question, classId: session.classId }, choice === 'on');
            session.disabledQuestions = disabled;
            await editStudyReply(interaction, preferenceList(ownerId, disabled, 0, choice === 'on'
                ? 'This question is back on for future quizzes.'
                : 'This question is turned off for future quizzes. Your current question and score are unchanged.'));
            return;
        }
        if (action === 'classes') {
            await interaction.deferUpdate();
            await editStudyReply(interaction, classMessage(ownerId));
            return;
        }
        if (action === 'class' || action === 'classpage') {
            const classId = action === 'class' ? interaction.values[0] : token;
            if (!CLASS_BY_ID.has(classId)) throw new Error('Unknown study class');
            await interaction.deferUpdate();
            if (classId === 'ap_lab' && action === 'class') {
                await editStudyReply(interaction, labCategoryMessage(ownerId));
            } else if (classId === 'ap_lecture') {
                const disabled = await preferencesFor(client, interaction.guildId, ownerId);
                await editStudyReply(interaction, topicMessage(ownerId, enabledBanks(await loadQuestionBanks(), disabled)));
            } else {
                const categories = await loadClassCategories(client, classId);
                await editStudyReply(interaction, classCategoriesMessage(ownerId, classId, categories, action === 'classpage' ? Number(index) : 0));
            }
            return;
        }
        if (action === 'labhome') {
            await interaction.deferUpdate();
            await editStudyReply(interaction, labCategoryMessage(ownerId));
            return;
        }
        if (action === 'labcategory') {
            const payload = labModelsMessage(ownerId, interaction.values?.[0] || token);
            await interaction.deferUpdate();
            await editStudyReply(interaction, payload);
            return;
        }
        if (action === 'labmodels') {
            const payload = labModeMessage(ownerId, (interaction.values || []).join(','));
            await interaction.deferUpdate();
            await editStudyReply(interaction, payload);
            return;
        }
        if (action === 'labdetails') {
            if (!labSetForSelection(token).optionalDetails) throw new Error('This set has no optional origin or supply questions.');
            const mask = labDetailsMask(index);
            await interaction.deferUpdate();
            await editStudyReply(interaction, labModeMessage(ownerId, token, mask));
            return;
        }
        if (action === 'labmode') {
            const mode = interaction.values?.[0];
            await interaction.deferUpdate();
            const disabled = await preferencesFor(client, interaction.guildId, ownerId);
            let questions = enabledQuestions(labQuestions(token, mode, labDetailsMask(index)), disabled);
            questions = await Promise.all(questions.map(async q => q.pairedMuscle ? configureMuscleFunctions(q, await getMuscleFunctionPreferences(client, interaction.guildId, ownerId, q)) : q));
            if (!questions.length) {
                await editStudyReply(interaction, countMessage(ownerId, 'Anatomy and Physiology Lab', 0, `study:configurelab:${ownerId}:${token}${labSetForSelection(token).optionalDetails ? `:${labDetailsMask(index)}` : ''}`));
                return;
            }
            if (questions.some(question => !imageForQuestion(question))) return await privateError(interaction, 'This model set needs its image files before it can start. Please try again after the photos are installed.');
            const set = labSetForSelection(token);
            const category = LAB_CATEGORIES.find(category => category.id === set.category)?.title || 'Anatomy and Physiology Lab';
            const session = createStudySession(interaction.guildId, ownerId, questions, `lab_${set.category}`);
            session.classId = 'ap_lab';
            session.fullLabSet = true;
            session.disabledQuestions = disabled;
            session.topicLabel = `Anatomy and Physiology Lab • ${category} • ${set.title} • ${mode === 'typed' ? 'Type in' : 'Multiple choice'}`;
            await publishQuestion(interaction, session, client);
            return;
        }
        if (action === 'category') {
            await interaction.deferUpdate();
            const disabled = await preferencesFor(client, interaction.guildId, ownerId);
            const categories = await loadClassCategories(client, token);
            const selected = interaction.values[0];
            const category = categories.find(item => item.token === selected);
            if (selected !== 'random' && !category) throw new Error('Unknown class category');
            const enabledCategories = await loadClassCategories(client, token, { excludedIds: Object.keys(disabled) });
            const available = selected === 'random' ? enabledCategories.reduce((sum,item) => sum + item.count,0) : enabledCategories.find(item => item.token === selected)?.count || 0;
            const course = CLASS_BY_ID.get(token);
            await editStudyReply(interaction, countMessage(ownerId, `${course.label} • ${category?.label || 'Random'}`, available, `study:coursecount:${ownerId}:${token}:${selected}`));
            return;
        }
        if (action === 'coursecount') {
            await interaction.deferUpdate();
            const disabled = await preferencesFor(client, interaction.guildId, ownerId);
            const categories = await loadClassCategories(client, token, { excludedIds: Object.keys(disabled) });
            const questions = await loadClassQuestions(client, token, index, Number(interaction.values[0]), { excludedIds: Object.keys(disabled) });
            const course = CLASS_BY_ID.get(token);
            const session = createStudySession(interaction.guildId, ownerId, questions, `class_${token}`);
            session.classId = token;
            session.fullLabSet = token.endsWith('_lab') && index !== 'random' && questions.length === categories.find(item => item.token === index)?.count;
            session.disabledQuestions = disabled;
            session.topicLabel = `${course.label} • ${categories.find(item => item.token === index)?.label || 'Random'}`;
            await publishQuestion(interaction, session, client);
            return;
        }
        if (action === 'topic') {
            const topicId = interaction.values[0];
            if (topicId !== 'random' && !TOPIC_BY_ID.has(topicId)) throw new Error('Unknown study topic');
            await interaction.deferUpdate();
            const disabled = await preferencesFor(client, interaction.guildId, ownerId);
            const banks = enabledBanks(await loadQuestionBanks(), disabled);
            const available = topicId === 'random' ? [...banks.values()].flat().length : banks.get(topicId).length;

            await editStudyReply(interaction, countMessage(ownerId, TOPIC_BY_ID.get(topicId)?.label || 'Random A&P', available, `study:count:${ownerId}:${topicId}`));
            return;
        }
        if (action === 'count') {
            await interaction.deferUpdate();
            const disabled = await preferencesFor(client, interaction.guildId, ownerId);
            const banks = enabledBanks(await loadQuestionBanks(), disabled);
            const questions = selectQuestions(banks, token, Number(interaction.values[0]));
            const session = createStudySession(interaction.guildId, ownerId, questions, token);
            session.classId = 'ap_lecture';
            session.disabledQuestions = disabled;
            await publishQuestion(interaction, session, client);
            return;
        }
        if (action === 'report_submit') return await submitQuestionReport(interaction, client, token);
        const session = getStudySession(interaction.guildId, ownerId, token);
        if (action === 'report') {
            if (!session) throw new Error('This study session has expired. Start /test again.');
            if (!session.answeredQuestions.has(Number(index))) checkStudyAction(session, index, revision);
            return await interaction.showModal(questionReportModal(session, Number(index), interaction));
        }
        checkStudyAction(session, index, revision);
        const q = session.questions[session.index];
        if (action === 'image') {
            if (!imageForQuestion(q)) throw new Error('This question has no lecture figure.');
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            await editStudyReply(interaction, lecturePreview(q));
            return;
        }
        if (['musclefunctions', 'musclefunctiontoggle', 'musclefunctionreturn', 'musclefunctionmode'].includes(action)) {
            if (!q.pairedMuscle) throw new Error('This card has no function choices.');
            if (action === 'musclefunctions') {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                const off = await getMuscleFunctionPreferences(client, session.guildId, ownerId, q);
                await editStudyReply(interaction, muscleFunctionPanel(session, q, off, await getMuscleFunctionMode(client, session.guildId, ownerId)));
            } else {
                await interaction.deferUpdate();
                if (action === 'musclefunctionmode') {
                    if (!['on', 'off'].includes(choice)) throw new Error('Invalid function mode');
                    await setMuscleFunctionMode(client, session.guildId, ownerId, choice === 'on');
                    const off = await getMuscleFunctionPreferences(client, session.guildId, ownerId, q);
                    await editStudyReply(interaction, muscleFunctionPanel(session, q, off, choice === 'on'));
                } else if (action === 'musclefunctiontoggle') {
                    const [state, functionId] = String(choice).split('|');
                    if (!['on', 'off'].includes(state)) throw new Error('Invalid function preference');
                    const off = await setMuscleFunctionPreference(client, session, q, functionId, state === 'on');
                    // Settings use explicit ON/OFF targets; keep existing quiz controls valid until Back refreshes the card.
                    await editStudyReply(interaction, muscleFunctionPanel(session, q, off, await getMuscleFunctionMode(client, session.guildId, ownerId)));
                } else {
                    if (!session.answered) {
                        session.questions[session.index] = configureMuscleFunctions(q, await getMuscleFunctionPreferences(client, session.guildId, ownerId, q));
                        resetMuscleChoices(session); session.revision++;
                        if (session.pairedAnswerMessageId || session.publicQuestionId) await interaction.webhook.editMessage(session.pairedAnswerMessageId || session.publicQuestionId, questionMessage(session));
                    }
                    await editStudyReply(interaction, { content: 'Function choices saved. Continue with your question above. Your completed answer has not changed.', embeds: [], components: [] });
                }
            }
            return;
        }
        if (['musclenamechoice', 'muscleactionchoice'].includes(action)) {
            if (session.answered || !q.pairedMuscle || q.type !== 'multiple_choice') throw new Error('Invalid muscle answer selection');
            const selected = Number(choice);
            if (!(action === 'musclenamechoice' ? session.displayOrder : session.functionDisplayOrder).includes(selected)) throw new Error('Invalid muscle answer selection');
            if (action === 'musclenamechoice') session.muscleNameChoice = selected;
            else session.muscleFunctionChoice = selected;
            session.revision++;
            if (session.publicQuestionId && !session.pairedAnswerMessageId) {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                const privateMessage = await editStudyReply(interaction, questionMessage(session));
                session.pairedAnswerMessageId = privateMessage?.id;
                await interaction.webhook.editMessage(session.publicQuestionId, { components: [] });
            } else {
                await interaction.deferUpdate();
                await editStudyReply(interaction, questionMessage(session));
            }
            return;
        }
        if (action !== 'next' && action !== 'reward' && action !== 'streak' && !action.startsWith('challenge') && session.answered) throw new Error('This question has already been answered.');
        if (action === 'blank') {
            if (q.type !== 'fill_blank') throw new Error('This question does not accept a typed answer');
            if (q.pairedMuscle) {
                const count = activeMuscleFunctions(q).length;
                const modal = new ModalBuilder().setCustomId(actionId(session, 'typed')).setTitle(count ? 'Muscle and functions' : 'Identify the muscle')
                    .addComponents(row(new TextInputBuilder().setCustomId('muscle').setLabel('1. What is this muscle?').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100)));
                if (count) modal.addComponents(row(new TextInputBuilder().setCustomId('functions').setLabel(`2. Function(s) — ${count} required`).setPlaceholder('One enabled function per line').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(600)));
                await interaction.showModal(modal);
                return;
            }
            const modal = new ModalBuilder().setCustomId(actionId(session, 'typed')).setTitle('Fill in the blank')
                .addComponents(row(new TextInputBuilder().setCustomId('answer').setLabel('Your answer')
                    .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(300)));
            await interaction.showModal(modal);
            return;
        }
        // Mutate synchronously before the first await: repeated deliveries cannot score or advance twice.
        let payload;
        if (action.startsWith('challenge')) {
            await interaction.deferUpdate();
            await acceptLessonChallenge(session, client, Number(action.slice(9)));
            await showResult(interaction, session, session.lastCorrect, client);
            return;
        } else if (action === 'streak') {
            if (!session.lessonStreakError) throw new Error('No streak save is pending.');
            await interaction.deferUpdate();
            await showResult(interaction, session, session.lastCorrect, client);
            return;
        } else if (action === 'reward') {
            if (!session.answered || !session.lastCorrect || session.reward?.status !== 'failed') throw new Error('This reward is already saved or being processed.');
            const pending = Promise.all([settleStudyReward(session, client), creditTestQuestion(session, client)]);
            await interaction.deferUpdate();
            await pending;
            await showResult(interaction, session, true, client);
            return;
        } else if (action === 'skip') {
            const previousPublicId = session.publicQuestionId;
            skipStudyQuestion(session);
            const finished = session.index + 1 === session.questions.length;
            if (!finished) nextStudyQuestion(session);
            if (previousPublicId) await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            else await interaction.deferUpdate();
            if (previousPublicId) await interaction.webhook.editMessage(previousPublicId, { components: [] });
            if (!finished) {
                await publishQuestion(interaction, session, client);
            } else {
                const summary = { content: '', embeds: [new EmbedBuilder().setTitle('🏆 Test Complete')
                    .setDescription(`Correct: **${session.score}**\nIncorrect: **${session.questions.length - session.score - session.skipped}**\nSkipped: **${session.skipped}**\n${COIN_EMOJI} Total Merit Coins Earned: **${session.moneyEarned} Merit Coins**`)],
                    components: [row(button(`study:classes:${ownerId}`, '📚 Choose another class', ButtonStyle.Secondary))], attachments: [], files: [] };
                await editStudyReply(interaction, summary);
            }
            return;
        } else if (action === 'next') {
            nextStudyQuestion(session);
            await interaction.deferUpdate();
            await publishQuestion(interaction, session, client);
            return;
        } else if (action === 'order' && q.type === 'ordering') {
            chooseOrderItem(session, Number(interaction.values[0]));
            payload = questionMessage(session);
        } else if (action === 'undo' && q.type === 'ordering') {
            undoOrderItem(session);
            payload = questionMessage(session);
        } else {
            let answer;
            if (action === 'musclesubmit' && q.pairedMuscle && q.type === 'multiple_choice') {
                if (session.muscleNameChoice === null || (activeMuscleFunctions(q).length > 0 && session.muscleFunctionChoice === null)) throw new Error('Choose both muscle and functions before submitting.');
                answer = { muscle: q.options[session.muscleNameChoice], functionIds: session.muscleFunctionChoice === 0 ? activeMuscleFunctions(q).map(f => f.id) : ['incorrect-choice'] };
            } else if (action === 'typed' && q.pairedMuscle) answer = { muscle: interaction.fields.getTextInputValue('muscle'), functions: activeMuscleFunctions(q).length ? interaction.fields.getTextInputValue('functions') : '' };
            else if (action === 'choice' && q.type === 'multiple_choice' && session.displayOrder.includes(Number(choice))) answer = [Number(choice)];
            else if (action === 'typed' && q.type === 'fill_blank') answer = interaction.fields.getTextInputValue('answer');
            else if (action === 'ordered' && q.type === 'ordering' && session.order.length === q.options.length) answer = [...session.order];
            else throw new Error('Invalid answer action');
            if (q.pairedMuscle) session.muscleFeedback = gradeMuscleAnswer(q, answer);
            const correct = submitStudyAnswer(session, answer);
            const pending = Promise.all([settleStudyReward(session, client), creditTestQuestion(session, client)]);
            await interaction.deferUpdate();
            await pending;
            await showResult(interaction, session, correct, client);
            return;
        }
        await interaction.deferUpdate();
        if (session.publicQuestionId) await interaction.webhook.editMessage(session.publicQuestionId, { attachments: [], files: [], ...payload });
        else await editStudyReply(interaction, payload);
    } catch (error) {
        // Log the detailed failure; malformed banks should never be presented as student answers.
        const { logger } = await import('../../utils/logger.js');
        logger.warn('Study interaction failed', { message: error.message });
        await privateError(interaction, error.message.startsWith('This ') || error.message.startsWith('Answer ') || error.message.startsWith('Unknown ')
            ? error.message : 'Unable to load this study question. Use /test to try again.');
    }
}
