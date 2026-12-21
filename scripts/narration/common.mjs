// 낭독 파이프라인 공용 도구. 작품 패키지를 읽고, 줄(clip) 목록을 만들고, Gemini를 부른다.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const APP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const TTS_MODEL = process.env.NARRATION_TTS_MODEL ?? 'gemini-3.8-flash-tts';
export const LISTEN_MODEL = process.env.NARRATION_LISTEN_MODEL ?? 'gemini-3.8-flash';

/** --story <slug> --out <dir> [--filler-speaker X] [나머지 위치 인자]를 읽는다. */
export function parseArgs(argv = process.argv.slice(2)) {
  const options = { rest: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) options[arg.slice(2)] = argv[++i];
    else options.rest.push(arg);
  }
  if (!options.story || !options.out) {
    throw new Error('사용: --story <slug> --out <작업 폴더> (작업 폴더는 저장소 밖 임시 폴더를 권장)');
  }
  // node 안에서 ffmpeg에 넘길 경로라 /c/... 꼴은 C:/...로 바꾼다.
  options.out = resolve(options.out.replace(/^\/([a-zA-Z])\//, '$1:/'));
  return options;
}

/** 작품 패키지와 생성 결과를 읽는다. 패키지는 npm run content:generate가 끝난 상태여야 한다. */
export function loadStory(slug) {
  const pkgDir = join(APP_DIR, 'content/stories', slug);
  const story = parse(readFileSync(join(pkgDir, 'story.yaml'), 'utf8'));
  const cast = parse(readFileSync(join(pkgDir, 'cast.yaml'), 'utf8'));
  const content = JSON.parse(readFileSync(join(pkgDir, 'generated/generated-story-content.json'), 'utf8'));
  const packageData = JSON.parse(readFileSync(join(pkgDir, 'generated/story-package.generated.json'), 'utf8'));
  return {
    slug,
    pkgDir,
    story,
    cast,
    content,
    sourceDigest: packageData.sourceDigest,
    audioDir: join(APP_DIR, 'assets/story', slug, 'audio'),
    filePrefix: story.storyId.toLowerCase(),
  };
}

/**
 * 낭독 줄 목록. clipId는 story-package.mjs의 narrationUtteranceSlug와 같은 규칙이다
 * (장면 id에서 "<storyId>-"를 뗀 소문자 + 세그먼트 순번 3자리, 그림 세그먼트도 순번에 센다).
 * 채움말은 dialogue-thinking-<n>이고 화자는 --filler-speaker로 정한다.
 */
export function buildClips(loaded, fillerSpeaker) {
  const { story, content, cast } = loaded;
  const prefix = `${story.storyId}-`;
  const clips = [];
  for (const scene of content.scenes) {
    const stem = (scene.id.startsWith(prefix) ? scene.id.slice(prefix.length) : scene.id).toLowerCase();
    scene.segments.forEach((segment, index) => {
      if (segment.kind !== 'utterance') return;
      clips.push({ clipId: `${stem}-${String(index + 1).padStart(3, '0')}`, sceneId: scene.id, speaker: segment.speaker, text: segment.text });
    });
  }
  const fillers = story.thinkingFillers ?? [];
  if (fillers.length > 0) {
    if (!fillerSpeaker || !cast.speakers[fillerSpeaker]) {
      throw new Error(`thinkingFillers가 있어 --filler-speaker가 필요하다 (cast 화자 중 하나: ${Object.keys(cast.speakers).join(', ')})`);
    }
    fillers.forEach((text, index) => clips.push({ clipId: `dialogue-thinking-${index + 1}`, sceneId: null, speaker: fillerSpeaker, text }));
  }
  return clips;
}

export function speakersOf(clips) {
  return [...new Set(clips.map((clip) => clip.speaker))];
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function apiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY 환경 변수가 필요하다 (값은 출력하지 말 것)');
  return key;
}

/** generateContent 한 번. 실패하면 상태와 응답 앞부분을 담아 던진다. */
export async function gemini(model, body) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': apiKey(), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(`${model} ${response.status} ${JSON.stringify(json).slice(0, 400)}`);
  return json;
}

export function responseText(json) {
  return json.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
}
