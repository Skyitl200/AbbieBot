import { labDetailsMask, includeLabQuestion } from './labDetails.js';
import { configureMuscleFunctions } from './muscleFunctions.js';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder } from 'discord.js';
import { shuffle } from './questions.js';

const loadModels = file => JSON.parse(readFileSync(new URL(`../../../study-data/lab-models/${file}`, import.meta.url), 'utf8')).models;
export const LAB_MODELS = loadModels('early-development.json');
const nerveModels = loadModels('nerves.json');
const eyeAnatomyModels = loadModels('eye-anatomy.json');
const headNeckMuscles = loadModels('head-neck-muscles.json');
const arteryModels = loadModels('arteries.json');
const veinModels = loadModels('veins.json');
const pigModels = loadModels('pig-anatomy.json');
const heartAnatomyModels = loadModels('heart-anatomy.json');
export const LAB_SETS = [
    { id: 'heart-anatomy', title: '3D Heart Anatomy', category: 'heart', showStructureList: true, imageCount: 1, models: heartAnatomyModels, pendingStructures: heartAnatomyModels.filter(m => m.verificationStatus === 'reference-only').map(m => m.name), pendingNote: 'These textbook structures are not clearly exposed in this photo and have no identification question.' },
    { id: 'cardiac-conduction', title: 'Cardiac Conduction 3D Model', category: 'heart', showStructureList: true, sharedPhoto: true, models: loadModels('cardiac-conduction.json') },
    { id: 'pig-anatomy', title: 'Pig Dissection of Veins and Arteries', category: 'blood-vessels', showStructureList: true, imageCount: 1, models: pigModels, pendingStructures: pigModels.filter(m => m.verificationStatus === 'reference-only').map(m => m.name), pendingNote: 'These vessels are obscured in this view and have no identification question.' },
    { id: 'blood-cell-models', title: 'Models of WBCS + RBC', category: 'blood', keepModelQuestionsTogether: true, showStructureList: true, models: loadModels('blood-cell-models.json') },
    { id: '16-day-embryo', title: '3D Model of 16 Day Embryo', category: 'reproductive', showStructureList: true, sharedPhoto: true, models: loadModels('16-day-embryo.json') },
    { id: 'vein-artery-structure', title: 'Veins and Artery 3D Model', category: 'blood-vessels', showStructureList: true, sharedPhoto: true, models: loadModels('vein-artery-structure.json') },
    { id: 'veins', title: 'Veins', category: 'blood-vessels', showStructureList: true, imageCount: 2, itemNoun: 'veins', optionalDetails: true, detailLabels: ['Drains', 'Empties into'], detailPrompts: ['Drains questions', 'Empties into questions'], detailDescription: 'choose whether to include drainage areas and outflow pathways.', models: veinModels, pendingStructures: veinModels.filter(m => m.verificationStatus === 'reference-only').map(m => m.name), pendingNote: 'Identification is unavailable for these obscured vessels; their drains and empties-into questions are available when enabled.' },
    { id: 'arteries', title: 'Arteries', itemNoun: 'arteries', category: 'blood-vessels', showStructureList: true, imageCount: 2, optionalDetails: true, models: arteryModels, pendingStructures: arteryModels.filter(m => m.verificationStatus === 'reference-only').map(m => m.name), pendingNote: 'Identification is unavailable for these obscured vessels; their origin and supply questions are available when enabled.' },
    { id: 'skin-model', title: '3D Skin Model', category: 'integumentary', showStructureList: true, sharedPhoto: true, models: loadModels('skin-model.json') },
    { id: 'compound-microscope', title: 'Anatomy of the Compound Microscope', category: 'histology', showStructureList: true, sharedPhoto: true, models: loadModels('compound-microscope.json') },
    { id: 'anatomical-positions', title: 'Anatomical Positions', category: 'anatomical-terminology', showStructureList: true, models: loadModels('anatomical-positions.json') },
    { id: 'cell-anatomy', title: '3D Anatomy of the Cell Model', category: 'cells', showStructureList: true, sharedPhoto: true, models: loadModels('cell-anatomy.json') },
    { id: 'mitosis', title: 'Mitosis', category: 'histology', showStructureList: true, models: loadModels('mitosis.json') },
    { id: 'early-development', title: 'Early Development Models', category: 'reproductive', models: LAB_MODELS },
    { id: 'one-month-embryo', title: '3D Model of 1 Month Embryo Parts', category: 'reproductive', showStructureList: true, models: loadModels('one-month-embryo.json') },
    { id: 'developing-baby', title: '3D Models of Developing Baby Stages (READ QUESTIONS)', category: 'reproductive', showStructureList: true, models: loadModels('developing-baby.json') },
    { id: 'starfish-development', title: 'Starfish Development', category: 'reproductive', showStructureList: true, models: loadModels('starfish-development.json') },
    { id: 'fetal-circulation', title: '3D Model of Fetal Circulation', category: 'reproductive', showStructureList: true, models: loadModels('fetal-circulation.json') },
    { id: 'ovary', title: '3D Model of Ovary', category: 'reproductive', showStructureList: true, models: loadModels('ovary.json') },
    { id: 'female-sagittal', title: '3D Model of Female Reproductive System (Sagittal View)', category: 'reproductive', showStructureList: true, models: loadModels('female-sagittal.json') },
    { id: 'female-reproductive', title: '3D Model of Female Reproductive System (Frontal View)', category: 'reproductive', showStructureList: true, models: loadModels('female-reproductive.json') },
    { id: 'testis-epididymis', title: '3D Model of Partially Sectioned Testis and Epididymis', category: 'reproductive', showStructureList: true, models: loadModels('testis-epididymis.json') },
    { id: 'male-reproductive', title: '3D Model of Male Reproductive System', category: 'reproductive', showStructureList: true, models: loadModels('male-reproductive.json') },
    { id: 'liver', title: '3D Model of Liver', category: 'digestive', showStructureList: true, models: loadModels('liver.json') },
    { id: 'ileum', title: '3D Model of Ileum', category: 'digestive', showStructureList: true, models: loadModels('ileum.json') },
    { id: 'pancreas', title: '3D Model of Pancreas', category: 'digestive', showStructureList: true, models: loadModels('pancreas.json') },
    { id: 'teeth', title: '3D Model of Teeth', category: 'digestive', showStructureList: true, models: loadModels('teeth.json') },
    { id: 'stomach-layers', title: '3D Model of Stomach Layers', category: 'digestive', showStructureList: true, models: loadModels('stomach-layers.json') },
    { id: 'digestive-system', title: '3D Model of the Digestive System', category: 'digestive', showStructureList: true, models: loadModels('digestive-system.json') },
    { id: 'upper-gi', title: 'Upper GI Tract 3D Model', category: 'digestive', showStructureList: true, models: loadModels('upper-gi.json') },
    { id: 'stomach', title: '3D Model of the Stomach', category: 'digestive', showStructureList: true, models: loadModels('stomach.json') },
    { id: 'larynx-posterior', showStructureList: true, title: '3D Model of Larynx Posterior view', category: 'respiratory', models: loadModels('larynx-posterior.json') },
    { id: 'upper-respiratory', title: 'Upper Respiratory 3D Model', category: 'respiratory', models: loadModels('upper-respiratory.json') },
    { id: 'lungs-larynx', title: 'Lungs and Larynx 3D Model', category: 'respiratory', models: loadModels('lungs-larynx.json') },
    { id: 'lower-urinary', title: '3D Model of the Ureters, Urinary Bladder, and Urethra', category: 'urinary', models: loadModels('lower-urinary.json') },
    { id: 'nephron-2', title: 'Nephron Model 2', category: 'urinary', models: loadModels('nephron-2.json') },
    { id: 'nephron-1', title: 'Nephron Model 1', category: 'urinary', models: loadModels('nephron-1.json') },
    { id: 'urinary-system', title: '3D Model of Urinary System', category: 'urinary', models: loadModels('urinary-system.json') },
    { id: 'kidney', title: 'Kidney 3D Model', category: 'urinary', models: loadModels('kidney.json') },
    { id: 'bronchial-tree', title: 'Bronchial Tree 3D Model', category: 'respiratory', models: loadModels('bronchial-tree.json') },
    { id: 'spinal-cord-cross-section', title: '3D Spinal cord cross-section', category: 'nervous', showStructureList: true, models: loadModels('spinal-cord-cross-section.json') },
    { id: 'nerves', title: '3D Model of the Nerves', category: 'nervous', showStructureList: true, models: nerveModels.filter(model => model.verificationStatus !== 'pending'), pendingStructures: nerveModels.filter(model => model.verificationStatus === 'pending').map(model => model.name) },
    { id: 'neuron', title: '3D Neuron Model', category: 'nervous', showStructureList: true, models: loadModels('neuron.json') },
    { id: 'brain-ventricles', title: '3D Model of the Brain Ventricles', category: 'nervous', showStructureList: true, models: loadModels('brain-ventricles.json') },
    { id: 'meninge-protection', title: '3D Meninge Protection of the Brain', category: 'nervous', showStructureList: true, models: loadModels('meninge-protection.json') },
    { id: 'sheep-brain', title: "3D Sheep's Brain Structures", category: 'nervous', showStructureList: true, models: loadModels('sheep-brain.json') },
    { id: 'brain-left-sagittal', title: '3D Model of the Structures of the Brain - Left Sagittal View', category: 'nervous', showStructureList: true, models: loadModels('brain-left-sagittal.json') },
    { id: 'knee-joint', title: '3D Knee Joint Anatomy (Synovial Joints)', category: 'joints', showStructureList: true, models: loadModels('knee-joint.json') },
    { id: 'osteo-bone', title: '3D Osteo Bone Diagram', category: 'bones', showStructureList: true, sharedPhoto: true, models: loadModels('osteo-bone.json') },
    { id: 'carpals-pelvic-girdle', title: 'Carpals, and Pelvic girdle', category: 'bones', showStructureList: true, models: loadModels('carpals-pelvic-girdle.json') },
    { id: 'upper-limb-bones', title: 'Clavicle, Scapula, Humerus, Radius and Ulna', category: 'bones', showStructureList: true, models: loadModels('upper-limb-bones.json') },
    { id: 'vertebrae-spine', title: 'Vertebrae, and Spine', category: 'bones', showStructureList: true, models: loadModels('vertebrae-spine.json') },
    { id: 'long-bone-parts', title: '3D Parts of the Long Bone', category: 'bones', showStructureList: true, sharedPhoto: true, models: loadModels('long-bone-parts.json') },
    { id: 'femur-tibia-fibula-foot', title: 'Femur, Tibia & Fibula, and Foot', category: 'bones', showStructureList: true, models: loadModels('femur-tibia-fibula-foot.json') },
    { id: 'head-bones-fetal-skull', title: 'Bones of the Head + Fetal Skull', category: 'bones', showStructureList: true, pendingStructures: ['Posterior fontanelle'], models: loadModels('head-bones-fetal-skull.json') },
    { id: 'olfactory-system', title: '3D Olfactory System Model', category: 'special-senses', showStructureList: true, sharedPhoto: true, models: loadModels('olfactory-system.json') },
    { id: 'tongue-taste-buds', title: '3D Tongue and Taste Buds Model', category: 'special-senses', showStructureList: true, models: loadModels('tongue-taste-buds.json') },
    { id: 'ear-model', title: '3D Model of the Ear', category: 'special-senses', showStructureList: true, models: loadModels('ear-model.json') },
    { id: 'inner-ear', title: '3D Structure of the Inner Ear', category: 'special-senses', showStructureList: true, models: loadModels('inner-ear.json') },
    { id: 'eye-anatomy', title: '3D Model of Eye Anatomy', category: 'special-senses', showStructureList: true, models: eyeAnatomyModels.filter(model => model.verificationStatus !== 'pending'), pendingStructures: eyeAnatomyModels.filter(model => model.verificationStatus === 'pending').map(model => model.name) },
    { id: 'cow-eye-dissection', title: 'Cow Eye Dissection', category: 'special-senses', showStructureList: true, sharedPhoto: true, models: loadModels('cow-eye-dissection.json') },
    { id: 'head-neck-muscles', title: '3D Muscles of the Face, Head, and Neck', category: 'muscular', showStructureList: true, models: headNeckMuscles.filter(model => model.verificationStatus === 'ready'), pendingStructures: headNeckMuscles.filter(model => model.verificationStatus !== 'ready').map(model => model.name) },
    { id: 'lower-extremities', title: '3D Muscles of the lower extremities (hip, thigh, knee, leg, ankle, and foot)', category: 'muscular', showStructureList: true, models: loadModels('lower-extremities.json') },
    { id: 'neuromuscular-junction', title: '3D Neuromuscular Junction Model', category: 'muscular', showStructureList: true, sharedPhoto: true, models: loadModels('neuromuscular-junction.json') },
    { id: 'sarcomere', title: '3D Model of Sarcomere', category: 'muscular', showStructureList: true, models: loadModels('sarcomere.json') },
];
export const LAB_CATEGORIES = [
    { id: 'heart', title: 'Heart' },
    { id: 'blood', title: 'Blood' },
    { id: 'blood-vessels', title: 'Blood Vessels' },
    { id: 'integumentary', title: 'Integumentary System' },
    { id: 'anatomical-terminology', title: 'Anatomical Terminology' },
    { id: 'cells', title: 'Cells' },
    { id: 'histology', title: 'Microscope and Histology' },
    { id: 'joints', title: 'Joints' },
    { id: 'bones', title: 'Bones' },
    { id: 'reproductive', title: 'Reproductive System', chapter: 26 },
    { id: 'respiratory', title: 'Respiratory Tract', chapter: 22 },
    { id: 'urinary', title: 'Urinary System', chapter: 23 },
    { id: 'digestive', title: 'Digestive System', chapter: 23 },
    { id: 'nervous', title: 'Nervous System' },
    { id: 'special-senses', title: 'Special Senses' },
    { id: 'muscular', title: 'Muscles' },
];
const allModels = LAB_SETS.flatMap(set => set.models);
const row = component => new ActionRowBuilder().addComponents(component);
export const labSetForSelection = selection => LAB_SETS.find(set => set.id === selection) || LAB_SETS[0];
const back = (owner, category) => row(new ButtonBuilder().setCustomId(`study:labcategory:${owner}:${category}`).setLabel('Choose model set').setStyle(ButtonStyle.Secondary));
export function labModelImage(question) {
    const model = allModels.find(model => model.id === question.labModelId);
    if (!model) return null;
    const path = fileURLToPath(new URL(`../../../study-assets/lab-models/${model.expectedImageFile}`, import.meta.url));
    return existsSync(path) ? { path, asset: { file: model.expectedImageFile.split('/').at(-1) } } : null;
}
export function selectedLabModels(selection) {
    const set = LAB_SETS.find(set => set.id === selection);
    if (set) return [...set.models];
    // Keep buttons from earlier eight-model menus functional.
    const tokens = selection.split(',');
    if (!tokens.length || tokens.length > LAB_MODELS.length || new Set(tokens).size !== tokens.length || tokens.some(token => !/^[0-7]$/.test(token))) throw new Error('Unknown model selection');
    return tokens.map(token => LAB_MODELS[Number(token)]);
}
export function labCategoryMessage(owner) {
    return { content: '', embeds: [new EmbedBuilder({ title: '🔬 Anatomy and Physiology Lab', description: 'Choose a category, then choose a model set and your answer mode.' })], components: [
        row(new StringSelectMenuBuilder().setCustomId(`study:labcategory:${owner}`).setPlaceholder('Choose a category').addOptions(LAB_CATEGORIES.map(category => ({ label: category.title, value: category.id, description: `${LAB_SETS.filter(set => set.category === category.id).length} model set(s)${category.chapter ? ` · Chapter ${category.chapter}` : ''}` })))),
        row(new ButtonBuilder().setCustomId(`study:classpage:${owner}:ap_lab:0`).setLabel('Other saved lab categories').setStyle(ButtonStyle.Secondary)),
        row(new ButtonBuilder().setCustomId(`study:classes:${owner}`).setLabel('Classes').setStyle(ButtonStyle.Secondary)),
    ] };
}
export function labModelsMessage(owner, categoryId = 'reproductive') {
    const category = LAB_CATEGORIES.find(category => category.id === categoryId);
    if (!category) throw new Error('Unknown lab category');
    const sets = LAB_SETS.filter(set => set.category === category.id);
    const missing = sets.some(set => set.models.some(model => !labModelImage({ labModelId: model.id })));
    return { content: '', embeds: [new EmbedBuilder({ title: `${category.title} · Model Sets`, description: 'Choose a set to study its images together.\n\n' + (missing ? 'Some model photos are unavailable. Sets need all their photos before a quiz can start.' : 'Identify the model or the structure indicated by the arrow. Use multiple choice or type your answer.') })], components: [
        row(new StringSelectMenuBuilder().setCustomId(`study:labmodels:${owner}`).setPlaceholder('Choose a model set').addOptions(sets.map(set => ({ label: set.title, value: set.id, description: set.imageCount ? `${set.models.length} ${set.itemNoun || 'structures'} · ${set.imageCount} original photos` : `${set.models.length} ${set.sharedPhoto ? 'structures · 1 original photo' : 'images studied together'}` })))),
        row(new ButtonBuilder().setCustomId(`study:labhome:${owner}`).setLabel('Back to Anatomy and Physiology Lab').setStyle(ButtonStyle.Secondary)),
    ] };
}
export function labModeMessage(owner, selection, detailMask = 0) {
    const models = selectedLabModels(selection);
    const set = labSetForSelection(selection);
    const mask = labDetailsMask(detailMask);
    const detailLabels = set.detailLabels || ['Origins', 'Supplies'];
    const detailPrompts = set.detailPrompts || ['Origin questions', 'Supply questions'];
    const optionalText = set.optionalDetails ? `\n\n**Before you begin:** ${set.detailDescription || 'choose whether to include origins and supply areas.'}\n**${detailPrompts[0]}: ${mask & 1 ? 'ON' : 'OFF'} · ${detailPrompts[1]}: ${mask & 2 ? 'ON' : 'OFF'}**\nThen choose your answer mode to start. These choices apply only to your quiz.` : '';
    const extraRows = set.optionalDetails ? [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`study:labdetails:${owner}:${selection}:${mask ^ 1}`).setLabel(`${detailLabels[0]}: ${mask & 1 ? 'ON' : 'OFF'}`).setStyle(mask & 1 ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`study:labdetails:${owner}:${selection}:${mask ^ 2}`).setLabel(`${detailLabels[1]}: ${mask & 2 ? 'ON' : 'OFF'}`).setStyle(mask & 2 ? ButtonStyle.Success : ButtonStyle.Secondary),
    )] : [];
    return { content: '', embeds: [new EmbedBuilder({ title: 'Choose your answer mode', description: `${set.title} — ${set.imageCount ? `${labQuestions(selection, 'multiple_choice', mask).length} questions from ${set.imageCount} original photos` : `${set.sharedPhoto ? '' : 'all '}${models.length} ${set.sharedPhoto ? 'structures studied from one original photo' : 'photos studied together'}`}. Choose how you want to answer.${optionalText}${set.showStructureList ? `\n\nIncluded structures: ${models.map(model => model.name).join(', ')}.` : ''}${set.pendingStructures?.length ? `\n\nAwaiting a labeled reference: ${set.pendingStructures.join(', ')}. ${set.pendingNote || 'These structures are not included in this quiz yet.'}` : ''}` })], components: [
        row(new StringSelectMenuBuilder().setCustomId(`study:labmode:${owner}:${selection}${set.optionalDetails ? `:${mask}` : ''}`).setPlaceholder('Multiple choice or type in').addOptions(
            { label: 'Multiple choice', value: 'multiple_choice', description: 'Answer using A, B, C, or D' },
            { label: 'Type in answer', value: 'typed', description: 'Type a short answer; synonyms and minor typos accepted' })),
        ...extraRows,
        back(owner, set.category),
        row(new ButtonBuilder().setCustomId(`study:configurelab:${owner}:${selection}${set.optionalDetails ? `:${mask}` : ''}`).setLabel(set.category === 'bones' ? 'Choose bones' : 'Choose questions').setStyle(ButtonStyle.Secondary)),
    ] };
}
export function labQuestions(selection, mode, detailMask = 0) {
    if (!['multiple_choice', 'typed'].includes(mode)) throw new Error('Unknown answer mode');
    const models = selectedLabModels(selection);
    const groups = models.map(model => model.questions
        .filter(question => question.requiresModelImage && includeLabQuestion(question, detailMask))
        .map(question => {
            const base = { ...question, labModelId: model.id, modelName: model.name };
            if (question.pairedMuscle) return configureMuscleFunctions({ ...base, type: mode === 'typed' ? 'fill_blank' : 'multiple_choice', answers: question.typedAnswers || question.pairedMuscle.names });
            if (mode === 'multiple_choice') return base;
            const { options, correct, ...typed } = base;
            return { ...typed, type: 'fill_blank', question: question.typedQuestion || question.question, answers: [...new Set(question.typedAnswers)], competingAnswers: [...models.filter(other => other.id !== model.id && other.name !== model.name).flatMap(other => other.questions.flatMap(q => q.typedAnswers)), ...(question.targetType === 'action' ? question.incorrectAnswers || [] : [])].filter(answer => !question.typedAnswers.includes(answer)) };
        }));
    return labSetForSelection(selection).keepModelQuestionsTogether ? shuffle(groups).flat() : shuffle(groups.flat());
}
