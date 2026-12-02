# Paired muscle identification and function cards

Prepared set: **3D Muscles of the Face, Head, and Neck** for `/test → Anatomy and Physiology Lab → Muscles`.

## Answer flow

Every card has two linked questions: **What is this muscle?** and **What is its function or functions?**

- Typed: one modal with a required muscle-name box and a required function box. Enabled functions are entered one per line, in any order. Both enabled parts must be correct for a correct question/coin reward. In identification-only mode, only the name is required. Feedback reports the two parts independently.
- Multiple choice: separate A–D choices for the name and the enabled function set, followed by **Submit both answers**. With all functions on, the correct second choice lists all enabled functions. With one on, it lists only that function. Selecting either part alone does not submit or award credit. Selection highlights and feedback stay private.
- **Choose functions** beneath the question and result opens an ephemeral, muscle-specific ON/OFF panel. All functions start on. Every function may be turned off for that muscle to practice its name only. **Names only · all muscles** disables the function section across paired muscle cards for that student in that server, without erasing their individual function selections; **Include functions · all muscles** restores them. Preferences persist per member, server and muscle, and are shared between typed and multiple-choice modes. An unanswered card can be refreshed with the new requirements; an already graded card retains its original grading snapshot. New visits load the saved choices.

Function preferences are stored in existing PostgreSQL `temp_data` rows with no expiry, under `muscle-functions:<guild-or-dm>:<user>:<model>`. Advisory transaction locks serialize per-muscle edits. The all-muscles mode is stored separately at `muscle-functions-mode:<guild-or-dm>:<user>` so it is individual and can be reversed without overwriting existing muscle-specific choices. Unanswered cards refresh on Back, and subsequent questions reload saved choices.

## Content and photo verification

The manifest contains 15 muscle entries and 20 action choices from the supplied tables. **13 muscle cards / 18 actions are available** under Muscles. Frontalis/occipitalis and zygomaticus major/minor are separate. Source clarifications document corrected action wording; blinking/squinting and whistling/blowing/sucking are contexts rather than multiple independent functions.

All four uploaded JPG originals are retained byte-for-byte under `head-neck-muscles/originals`. Pointers were placed on the best matching frontal/lateral/posterior view. Every quiz image retains the source photo's full native dimensions and orientation. No crops or zoom are applied. `scripts/renderHeadNeckMuscles.py` reproduces the overlays and a labeled contact-sheet preview. Manifest source/output hashes and pointer coordinates allow verification.

**Levator labii superioris is pending a separate confirmed target:** the user identified its previous marker as Zygomaticus major, and that marker is now assigned to Zygomaticus major. It is excluded to avoid teaching the same target under two different names. All available cards use bright cyan (`#00ffff`) pointers with dark outlines.

**Buccinator remains pending**, and is explicitly listed as such in the set. It is deep to masseter and a confidently exposed target could not be verified in the supplied photos. Its question is excluded rather than marking a superficial neighboring muscle. An additional exposed view or a confirmed marked reference is needed to enable it. Trapezius remains the user's four-function toggle example in tests; it is not silently added to the table-defined scope.

## Validation

`node --test tests/muscle-functions.test.js tests/question-preferences.test.js` covers paired grading, all-to-one function focus, two typed inputs, two private multiple-choice selections, saved-setting isolation, individual names-only grading and reversible setting isolation, both live set answer modes, source/output hashes and native image dimensions. Focused existing quiz/reward/skip tests also pass. No live member preferences or quiz sessions are modified during validation.
