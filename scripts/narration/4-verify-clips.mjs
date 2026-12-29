// 4단계: 잘라 낸 mp3를 하나씩 받아 적어 대본과 비교한다(한글과 숫자만 남겨 비교).
// 불일치에는 받아 적기 잡음(인물 이름 철자 등)도 섞여 나오니 귀로 확인한다.
// 사용: node scripts/narration/4-verify-clips.mjs --story <slug> --out <작업 폴더> [clipId...]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LISTEN_MODEL, gemini, loadStory, parseArgs, readJson, responseText } from './common.mjs';

const options = parseArgs();
const { audioDir } = loadStory(options.story);
const only = options.rest;
const clips = readJson(join(options.out, 'clips-split.json')).filter((clip) => only.length === 0 || only.includes(clip.clipId));
const norm = (text) => text.replace(/[^가-힣0-9]/g, '');
const ASK = 'Transcribe this Korean audio exactly as heard, including sound words. Output only the Korean text. '
  + 'If the start or end is cut off mid-word, write [cut] there.';

async function transcribe(clip) {
  const data = readFileSync(join(audioDir, clip.fileName)).toString('base64');
  try {
    const json = await gemini(LISTEN_MODEL, {
      contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/mp3', data } }, { text: ASK }] }],
      generationConfig: { temperature: 0 },
    });
    return responseText(json).trim();
  } catch (error) {
    return `ERROR ${error.message}`;
  }
}

const results = [];
for (let i = 0; i < clips.length; i += 8) {
  const batch = clips.slice(i, i + 8);
  const heard = await Promise.all(batch.map(transcribe));
  batch.forEach((clip, j) => results.push({ clipId: clip.clipId, speaker: clip.speaker, text: clip.text, heard: heard[j], same: norm(clip.text) === norm(heard[j]) }));
}
writeFileSync(join(options.out, `verify${only.length ? '-partial' : ''}.json`), JSON.stringify(results, null, 2));
const bad = results.filter((result) => !result.same);
console.log(`${results.length - bad.length}/${results.length} match`);
for (const result of bad) console.log(result.clipId, result.speaker, JSON.stringify(result.text), '=>', JSON.stringify(result.heard));
