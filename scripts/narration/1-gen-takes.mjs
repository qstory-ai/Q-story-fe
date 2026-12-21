// 1단계: 화자마다 그 화자의 줄을 한 번에 이어 읽게 해서 wav 하나(take-<화자>.wav)로 받는다.
// 사용: node scripts/narration/1-gen-takes.mjs --story <slug> --out <작업 폴더> [--filler-speaker <화자>] [화자...]
// 다시 받기: --clips f06-004,f10-009 를 주면 그 줄만 이어 읽어 take-<화자>-retake.wav로 저장한다.
// 유료 호출이다. 화자 수만큼 TTS 요청이 나간다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TTS_MODEL, buildClips, gemini, loadStory, parseArgs, speakersOf } from './common.mjs';

const options = parseArgs();
const loaded = loadStory(options.story);
const clips = buildClips(loaded, options['filler-speaker']);
const pick = options.clips ? options.clips.split(',') : null;
mkdirSync(options.out, { recursive: true });
writeFileSync(join(options.out, 'clips.json'), JSON.stringify(clips, null, 2));

function withWavHeader(pcm, mime) {
  // 3.1 계열은 헤더 없는 24kHz 16bit PCM을 준다.
  const rate = Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

const speakers = speakersOf(clips).filter((speaker) => options.rest.length === 0 || options.rest.includes(speaker));
for (const speaker of speakers) {
  const lines = clips.filter((clip) => clip.speaker === speaker && (!pick || pick.includes(clip.clipId))).map((clip) => clip.text);
  if (lines.length === 0) continue;
  const voice = loaded.cast.speakers[speaker];
  // 이 세 칸 구조를 지켜야 모델이 지시문을 소리 내 읽지 않는다.
  const prompt = `# AUDIO PROFILE\n${voice.profile}\n\n`
    + `### DIRECTOR'S NOTES\n${voice.direction}`
    + ' Read every transcript line in order, exactly as written, in natural Korean. Keep one steady voice.'
    + ' After each line, stay completely silent for about two seconds. Only the transcript is spoken.\n\n'
    + `#### TRANSCRIPT\n${lines.join('\n\n')}`;
  const started = Date.now();
  try {
    const json = await gemini(TTS_MODEL, {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.voice } } },
      },
    });
    const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!part) throw new Error(`${speaker}: 오디오가 없는 응답`);
    let audio = Buffer.from(part.inlineData.data, 'base64');
    if (audio.subarray(0, 4).toString() !== 'RIFF') audio = withWavHeader(audio, part.inlineData.mimeType);
    writeFileSync(join(options.out, `take-${speaker}${pick ? '-retake' : ''}.wav`), audio);
    console.log(speaker, `lines=${lines.length}`, `bytes=${audio.length}`, `ms=${Date.now() - started}`, `usage=${JSON.stringify(json.usageMetadata ?? {})}`);
  } catch (error) {
    console.error(String(error.message ?? error));
    process.exitCode = 1;
  }
}
