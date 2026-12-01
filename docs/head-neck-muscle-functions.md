# Paired muscle identification and function cards

Prepared set: **3D Muscles of the Face, Head, and Neck** for `/test → Anatomy and Physiology Lab → Muscles`.

## Answer flow

Every card has two linked questions: **What is this muscle?** and **What is its function or functions?**

- Typed: one modal with a required muscle-name box and a required function box. Enabled functions are entered one per line, in any order. Both parts must be correct for a correct question/coin reward. Feedback reports the two parts independently.
- Multiple choice: separate A–D choices for the name and the enabled function set, followed by **Submit both answers**. With all functions on, the correct second choice lists all enabled functions. With one on, it lists only that function. Selecting either part alone does not submit or award credit. Selection highlights and feedback stay private.
- **Choose functions** beneath the question and result opens an ephemeral, muscle-specific ON/OFF panel. All functions start on. The last enabled function cannot be turned off. Preferences persist per member, server and muscle, and are shared between typed and multiple-choice modes. An unanswered card can be refreshed with the new requirements; an already graded card retains its original grading snapshot. New visits load the saved choices.

Function preferences are stored in existing PostgreSQL `temp_data` rows with no expiry, under `muscle-functions:<guild-or-dm>:<user>:<model>`. Advisory transaction locks serialize edits and prevent concurrent changes from disabling the final active function.

## Content and remaining image work

`study-data/lab-models/head-neck-muscles.json` prepares 15 muscle cards with 20 individually selectable actions from the supplied tables. Frontalis/occipitalis and zygomaticus major/minor are separate. Source clarifications document corrected action wording; blinking/squinting and whistling/blowing/sucking are contexts rather than multiple distinct functions.

The supplied inline model photographs are not available as original workspace files. **The set is deliberately not registered in LAB_SETS and is not released.** The four original images must be uploaded, preserved at full framing, annotated and visually verified first. Buccinator is deep to masseter and must not be marked on a superficial neighboring muscle if it is not exposed. Trapezius is used in four-function toggle tests as the user's example; it is not silently added to the table-defined set without a supplied function reference.

Once the photographs are available: render/verify model pointer assets, update verification status and hashes, then register the manifest in the Muscles category. `labQuestions` already handles paired cards in both answer modes.

Validation: `node --test tests/muscle-functions.test.js tests/question-preferences.test.js`, plus focused existing quiz/skip regressions. No live quiz content or function preferences were changed during development.
