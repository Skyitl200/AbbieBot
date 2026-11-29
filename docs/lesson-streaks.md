# Lesson streaks

`/test` earns one lesson streak credit per Eastern calendar date. Qualification is based on actual answers, not score. Skipping never counts.

- Lab: answer all questions in a complete model set. Saved lab categories qualify only when the whole category was selected; random and partial selections do not.
- Lecture, TEAS, Nursing: answer at least 25 questions in one session. Credit occurs on answer 25, including in longer sessions.
- The first qualifying completion starts day 1. A qualifying completion on a later Eastern date, strictly before the previous credit's 24-hour deadline, adds a day and starts a new 24-hour deadline. Same-date completions do not extend it.
- After expiry, the next qualifying completion starts at 1. Best streak is retained. Dates use America/New_York; the deadline is always 24 elapsed hours, including DST transitions.
- Streaks belong to the Discord user across servers. Coins are awarded in the server where the daily credit is earned. DMs can earn streak credit but cannot earn server currency.

## Rewards and optional challenges

Daily credit pays `50 + current streak day`: 51 on day 1, 75 on day 25, 415 on day 365. This is in addition to normal question rewards. Same-day lessons and retries never pay another daily bonus.

Qualifying result cards offer **Accept 25 days · +1000 Merit** and **Accept 50 days · +2500 Merit**. Accept before reaching the target. Each is paid once per user when an accepted challenge reaches its target. A broken streak resets progress but preserves the accepted challenge so the student can try again. Claimed challenges stay claimed. Challenges and daily rewards are not retroactive.

## Storage and delivery

Records use persistent PostgreSQL `temp_data` keys `lesson-streak:<user-id>` with no expiry so best streak, receipts and challenge history survive restarts. No migration is needed. Per-user advisory transaction locks serialize completions, opt-ins and reminders. The same transaction commits the lesson record and wallet award. A failed save offers **Retry streak** without losing the quiz answer. Completion receipts protect retries, including a lost commit acknowledgement.

A minute cron job checks active streaks with two hours or less remaining, and sends a private Discord DM. A persisted deadline receipt suppresses repeated successful reminders after restarts. Failed DMs retry at 15-minute intervals until expiry. The student must allow DMs; there is no public-channel fallback. Missed warning windows during an outage cannot be delivered after the deadline. An external DM delivery followed by a database commit failure can cause a duplicate warning on retry; coin/streak updates remain atomic.

## Validation

`node --test tests/lesson-streaks.test.js` covers qualification, dates, deadlines, expiry, skipped answers, daily and milestone rewards, opt-in, transactional rollback, lost acknowledgements, reminder retries/deduplication, and the actual 25th-answer interaction path.

## Seasonal celebration artwork

A new daily credit displays a separate Christmas GIF beneath the private quiz results, preserving the lesson image. The current streak count is overlaid in gold. Animation, source framing and frame delays are preserved. Same-day repeats and challenge opt-ins do not show it again. The uploaded source is `src/assets/lesson-streaks/christmas.gif`; replace the seasonal configuration in `lessonStreakArtwork.js` after the holidays. Digits use rasterized DejaVu Sans Bold glyphs. Rendering runs in a worker, one render at a time, with a bounded eight-count cache so it does not block Discord's event loop. Rendering failures do not roll back an earned streak or reward.
