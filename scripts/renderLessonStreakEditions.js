import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { renderLessonStreakGIF } from '../src/services/study/lessonStreakImage.js';
const root = new URL('../src/assets/lesson-streaks/', import.meta.url);
const source = readFileSync(new URL('christmas.gif', root));
const directory = new URL('christmas-days/', root);
mkdirSync(directory, { recursive: true });
const versions = [];
for (let day = 1; day <= 90; day++) {
    const file = `day-${String(day).padStart(2, '0')}.gif`;
    const buffer = renderLessonStreakGIF(source, day);
    if (buffer.length > 8 * 1024 * 1024) throw new Error(`Day ${day} exceeds upload budget`);
    writeFileSync(new URL(file, directory), buffer);
    versions.push({ day, file, bytes: buffer.length, sha256: createHash('sha256').update(buffer).digest('hex') });
    if (day % 10 === 0) process.stdout.write(`Rendered days 1–${day}\n`);
}
writeFileSync(new URL('manifest.json', directory), JSON.stringify({ theme: 'Christmas edition', revealStartsAtFrame: 47,
    sourceSha256: createHash('sha256').update(source).digest('hex'), versions }, null, 2) + '\n');
