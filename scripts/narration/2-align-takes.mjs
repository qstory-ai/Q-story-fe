// 2단계: 이어 읽은 wav를 받아 적고, 대본 줄마다 시작·끝 초를 받는다(align-<화자>.json).
// 대본에 없는 말(지시문을 읽어 버린 경우 등)은 extra에 나온다. extra가 비어 있지 않으면 1단계를 다시 한다.
// 사용: node scripts/narration/2-align-takes.mjs --story <slug> --out <작업 폴더> [화자...]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LISTEN_MODEL, gemini, parseArgs, readJson, responseText, speakersOf } from './common.mjs';

const options = parseArgs();
const clips = readJson(join(options.out, 'clips.json'));
const span = { start: { type: 'number' }, end: { type: 'number' } };
const schema = {
  type: 'object',
  properties: {
    lines: { type: 'array', items: { type: 'object', properties: { index: { type: 'integer' }, spoken: { type: 'string' }, ...span }, required: ['index', 'spoken', 'start', 'end'] } },
    extra: { type: 'array', items: { type: 'object', properties: { spoken: { type: 'string' }, ...span }, required: ['spoken', 'start', 'end'] } },
  },
  required: ['lines', 'extra'],
};

for (const speaker of speakersOf(clips).filter((s) => options.rest.length === 0 || options.rest.includes(s))) {
  const lines = clips.filter((clip) => clip.speaker === speaker).map((clip) => clip.text);
  const audio = readFileSync(join(options.out, `take-${speaker}.wav`)).toString('base64');
  const ask = 'This Korean audio should read these script lines in order:\n'
    + lines.map((line, i) => `${i + 1}. ${line}`).join('\n')
    + '\nFor each script line, give the exact Korean words actually spoken for it, and its start and end time in seconds in the audio. '
    + 'Also list any extra speech that is not in the script (for example instructions read aloud), with times. Return JSON only.';
  const json = await gemini(LISTEN_MODEL, {
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: audio } }, { text: ask }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 },
  });
  const result = JSON.parse(responseText(json));
  if (result.lines.length !== lines.length) throw new Error(`${speaker}: 대본 ${lines.length}줄인데 받아 적기 ${result.lines.length}줄`);
  writeFileSync(join(options.out, `align-${speaker}.json`), JSON.stringify(result, null, 2));
  console.log(speaker, `lines=${result.lines.length}`, `extra=${result.extra.length}`, result.extra.map((e) => e.spoken).join(' / '));
}
