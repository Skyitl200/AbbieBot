import { parentPort, workerData } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { renderLessonStreakGIF } from './lessonStreakImage.js';
const rendered = renderLessonStreakGIF(readFileSync(workerData.file), workerData.days);
parentPort.postMessage(rendered);
