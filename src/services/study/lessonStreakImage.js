import { PNG } from 'pngjs';
import { parseGIF, decompressFrame } from 'gifuct-js';
import gifenc from 'gifenc';
const { GIFEncoder, quantize, applyPalette } = gifenc;
import { readFileSync } from 'node:fs';
const glyphs = PNG.sync.read(readFileSync(new URL('../../assets/lesson-streaks/numbers.png', import.meta.url)));
// The source reveals a badge after the burst, but its baked-in digits are 6/7.
// Replace only that numeric area and reveal the requested count with the badge.
export function drawLessonStreakNumber(image, days, frameIndex = 60) {
    if (!Number.isSafeInteger(days) || days < 1) throw new Error('Invalid lesson streak day');
    if (frameIndex < 47) return image;
    const sx = image.width / 720, sy = image.height / 432;
    for (let y = Math.round(111 * sy); y < Math.round(183 * sy); y++) {
        const sample = (y * image.width + Math.round(320 * sx)) * 4;
        const color = image.data.slice(sample, sample + 4);
        for (let x = Math.round(331 * sx); x < Math.round(390 * sx); x++) image.data.set(color, (y * image.width + x) * 4);
    }
    const digits = String(days);
    const scale = Math.min(100 * sy / 120, 130 * sx / ((digits.length - 1) * 70 + 90));
    const cellWidth = Math.floor(90 * scale), cellHeight = Math.floor(120 * scale);
    const advance = Math.floor(70 * scale);
    const left = Math.floor((image.width - (advance * (digits.length - 1) + cellWidth)) / 2);
    const top = Math.round(94 * sy);
    const opacity = Math.max(0, Math.min(1, (frameIndex - 47) / 8));
    for (let i = 0; i < digits.length; i++) {
        const digit = Number(digits[i]);
        for (let y = 0; y < cellHeight; y++) for (let x = 0; x < cellWidth; x++) {
            const src = (Math.floor(y / scale) * glyphs.width + digit * 90 + Math.floor(x / scale)) * 4;
            const dst = ((top + y) * image.width + left + i * advance + x) * 4;
            const alpha = glyphs.data[src + 3] / 255 * opacity;
            if (!alpha) continue;
            for (let c = 0; c < 3; c++) image.data[dst + c] = Math.round(glyphs.data[src + c] * alpha + image.data[dst + c] * (1 - alpha));
            image.data[dst + 3] = 255;
        }
    }
    return image;
}
export function renderLessonStreakNumber(source, days) {
    return PNG.sync.write(drawLessonStreakNumber(PNG.sync.read(source), days));
}
export function renderLessonStreakGIF(source, days) {
    const parsed = parseGIF(source);
    const { width, height } = parsed.lsd;
    const canvas = new Uint8ClampedArray(width * height * 4);
    const gif = GIFEncoder();
    let palette, previousIndex;
    let frameIndex = 0;
    for (const raw of parsed.frames) {
        if (!raw.image) continue;
        const frame = decompressFrame(raw, parsed.gct, true);
        const { left, top, width: fw, height: fh } = frame.dims;
        const previous = frame.disposalType === 3 ? canvas.slice() : null;
        for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
            const src = (y * fw + x) * 4;
            const dst = ((top + y) * width + left + x) * 4;
            if (frame.patch[src + 3]) canvas.set(frame.patch.subarray(src, src + 4), dst);
        }
        const image = drawLessonStreakNumber({ width, height, data: canvas.slice() }, days, frameIndex++);
        palette ||= quantize(image.data, 255);
        const index = applyPalette(image.data, palette);
        const delta = index.slice();
        if (previousIndex) for (let i = 0; i < index.length; i++) if (index[i] === previousIndex[i]) delta[i] = 255;
        gif.writeFrame(delta, width, height, { palette: [...palette, [0, 0, 0]], transparent: Boolean(previousIndex), transparentIndex: 255, dispose: 1, delay: frame.delay, repeat: 0 });
        previousIndex = index;
        if (frame.disposalType === 2) {
            for (let y = 0; y < fh; y++) canvas.fill(0, ((top + y) * width + left) * 4, ((top + y) * width + left + fw) * 4);
        } else if (previous) canvas.set(previous);
    }
    gif.finish();
    return Buffer.from(gif.bytes());
}
