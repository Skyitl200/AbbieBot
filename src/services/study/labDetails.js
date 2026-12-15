// Each setup message carries its own optional-section choices; no shared mutable user state.
export function labDetailsMask(value = 0) {
    if (!/^[0-3]$/.test(String(value))) throw new Error('Invalid optional question settings. Reopen your model set.');
    return Number(value);
}
export function includeLabQuestion(question, mask = 0) {
    const flags = labDetailsMask(mask);
    if (['origin', 'drains'].includes(question.questionKind)) return Boolean(flags & 1);
    if (['supply', 'empties'].includes(question.questionKind)) return Boolean(flags & 2);
    return true;
}
