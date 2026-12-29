// 3단계: 화자별 이어 읽기 wav를 줄 단위 mp3로 잘라 assets/story/<slug>/audio에 쓴다.
// 자르는 자리는 받아 적기가 준 줄 경계 근처의 실제 무음 구간이다. 경계 사이에 무음이 없으면 멈춘다.
// 줄 안에서 길게 쉬는 대사(예: "팔랑, 툭")는 경계가 밀릴 수 있다. 출력 표의 <-- check 줄은 4단계에서 꼭 확인한다.
// 파일명: <storyId 소문자>-<화자 소문자>-<sha256(화자\n대사\n캐스팅 버전) 앞 12자>.mp3.
// 올린 파일은 immutable로 캐시된다. 다시 녹음할 때는 cast.yaml의 castVersion을 올려 이름이 바뀌게 한다.
// 후처리: loudnorm I=-17 TP=-1 LRA=11, 24kHz mono, mp3 96k. ffmpeg와 ffprobe가 PATH에 있어야 한다.
// 사용: node scripts/narration/3-split-takes.mjs --story <slug> --out <작업 폴더>
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadStory, parseArgs, readJson, speakersOf } from './common.mjs';

const options = parseArgs();
const { audioDir, filePrefix, cast } = loadStory(options.story);
const clips = readJson(join(options.out, 'clips.json'));
mkdirSync(audioDir, { recursive: true });
const PAD = 0.08;
const report = [];

function silences(wav, duration) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-i', wav, '-af', 'silencedetect=noise=-42dB:d=0.18', '-f', 'null', '-'], { encoding: 'utf8' });
  const quiet = [];
  let open = null;
  for (const line of run.stderr.split('\n')) {
    const start = /silence_start: ([\d.]+)/.exec(line);
    const end = /silence_end: ([\d.]+)/.exec(line);
    if (start) open = Number(start[1]);
    if (end && open !== null) {
      quiet.push([open, Number(end[1])]);
      open = null;
    }
  }
  if (open !== null) quiet.push([open, duration]);
  return quiet;
}

for (const speaker of speakersOf(clips)) {
  const wav = join(options.out, `take-${speaker}.wav`);
  const mine = clips.filter((clip) => clip.speaker === speaker);
  const align = readJson(join(options.out, `align-${speaker}.json`)).lines.sort((a, b) => a.index - b.index);
  const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav], { encoding: 'utf8' }));
  const quiet = silences(wav, duration);

  // 줄 i와 i+1 경계: 두 줄 사이 무음 중 길고 받아 적기 경계에 가까운 것.
  // 경계마다 따로 고르면 줄 사이 쉼이 짧은 녹음에서 같은 무음을 두 경계가 함께 집는다.
  // 그래서 시간 순서가 지켜지는 조합 가운데 점수 합이 가장 큰 것을 고른다.
  let best = [{ total: 0, picks: [], end: -Infinity }];
  for (let i = 0; i < mine.length - 1; i++) {
    const lo = align[i].start + 0.2;
    const hi = align[i + 1].end - 0.2;
    const guess = (align[i].end + align[i + 1].start) / 2;
    const score = ([a, b]) => (b - a) - Math.abs((a + b) / 2 - guess) * 0.5;
    const between = quiet.filter(([a, b]) => b > lo && a < hi);
    const next = [];
    for (const candidate of between) {
      const before = best.filter((state) => state.end < candidate[0]).sort((x, y) => y.total - x.total)[0];
      if (before) next.push({ total: before.total + score(candidate), picks: [...before.picks, candidate], end: candidate[1] });
    }
    if (next.length === 0) throw new Error(`${speaker} ${i + 1}/${i + 2}: ${guess.toFixed(2)}초 근처에 무음이 없다`);
    best = next;
  }
  const cuts = best.sort((x, y) => y.total - x.total)[0].picks;

  mine.forEach((clip, i) => {
    // 앞뒤 무음은 줄이고 PAD만 남긴다.
    const leadEnd = i === 0 ? (quiet[0] && quiet[0][0] <= 0.05 ? quiet[0][1] : 0) : cuts[i - 1][1];
    const tailStart = i === mine.length - 1 ? (quiet.at(-1) && quiet.at(-1)[1] >= duration - 0.05 ? quiet.at(-1)[0] : duration) : cuts[i][0];
    const start = Math.max(0, leadEnd - PAD);
    const end = Math.min(duration, tailStart + PAD);
    const hash = createHash('sha256').update(`${speaker}\n${clip.text}\n${cast.castVersion}`).digest('hex').slice(0, 12);
    const fileName = `${filePrefix}-${speaker.toLowerCase()}-${hash}.mp3`;
    const target = join(audioDir, fileName);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', start.toFixed(3), '-to', end.toFixed(3), '-i', wav,
      '-af', 'loudnorm=I=-17:TP=-1:LRA=11', '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', target]);
    clip.fileName = fileName;
    clip.byteSize = statSync(target).size;
    const spoken = align[i];
    report.push({
      clipId: clip.clipId,
      speaker,
      cut: [start.toFixed(2), end.toFixed(2)],
      seconds: +(end - start).toFixed(2),
      alignSeconds: +(spoken.end - spoken.start).toFixed(2),
      chars: clip.text.length,
      text: clip.text,
    });
  });
}

writeFileSync(join(options.out, 'clips-split.json'), JSON.stringify(clips, null, 2));
writeFileSync(join(options.out, 'split-report.json'), JSON.stringify(report, null, 2));
for (const row of report) {
  const flag = Math.abs(row.seconds - row.alignSeconds) > 1.2 || row.seconds / Math.max(row.chars, 1) > 0.35 ? '  <-- check' : '';
  console.log(row.clipId.padEnd(20), row.speaker.padEnd(9), String(row.seconds).padStart(6), String(row.alignSeconds).padStart(6), row.text.slice(0, 28) + flag);
}
