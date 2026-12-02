// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { hanselGretelManifest } from '@/test-fixtures/hansel-gretel/manifest';

import {
  buildStoryTimeline,
  splitQuestionOutcomesAtClip,
  timelineClipAt,
  timelineFraction,
} from './story-timeline';

const manifest = hanselGretelManifest;
const timeline = buildStoryTimeline(manifest);
const playing = (clip) => ({
  status: 'playing-fixed',
  sceneId: clip.sceneId,
  audioGroupId: clip.audioGroupId,
  clipIndex: clip.clipIndex,
});

test('timeline covers every clip once, in story order, with no gaps', () => {
  const clipCount = manifest.scenes
    .flatMap((scene) => scene.audioGroupIds)
    .map((id) => manifest.audioGroups.find((group) => group.id === id).clips.length)
    .reduce((sum, count) => sum + count, 0);
  assert.equal(timeline.clips.length, clipCount);
  let cursor = 0;
  for (const clip of timeline.clips) {
    assert.equal(clip.start, cursor);
    assert.ok(clip.length > 0);
    cursor += clip.length;
  }
  assert.equal(timeline.total, cursor);
});

test('position never moves backwards while reading line after line', () => {
  let last = -1;
  for (const [index, clip] of timeline.clips.entries()) {
    const previous = timeline.clips[index - 1];
    // 다음 대사를 준비하는 동안: 상태는 새 대사인데 자막·진행률은 아직 앞 대사(끝, 1)다.
    if (previous) {
      const preparing = timelineFraction(timeline, manifest, playing(clip), {
        captionClipId: previous.clipId,
        clipProgress: 1,
      });
      assert.ok(preparing >= last, `went back while preparing clip ${index}`);
      last = preparing;
    }
    for (const clipProgress of [0, 0.5, 1]) {
      const at = timelineFraction(timeline, manifest, playing(clip), { captionClipId: clip.clipId, clipProgress });
      assert.ok(at >= last, `went back inside clip ${index}`);
      last = at;
    }
  }
  assert.ok(Math.abs(last - 1) < 1e-9);
});

test('idle is the start and complete is the end', () => {
  const narration = { captionClipId: null, clipProgress: 1 };
  assert.equal(timelineFraction(timeline, manifest, { status: 'idle', storyId: manifest.storyId }, narration), 0);
  assert.equal(
    timelineFraction(
      timeline,
      manifest,
      { status: 'complete', storyId: manifest.storyId, completedSceneId: manifest.endingSceneId },
      narration,
    ),
    1,
  );
});

test('a question holds the bar at the end of the lines it follows', () => {
  const anchor = manifest.questionAnchors[0];
  const groupClips = timeline.clips.filter((clip) => clip.audioGroupId === anchor.afterAudioGroupId);
  const lastClip = groupClips[groupClips.length - 1];
  const at = timelineFraction(
    timeline,
    manifest,
    { status: 'awaiting-question', sceneId: anchor.sceneId, anchorId: anchor.id, questionRound: 0 },
    { captionClipId: null, clipProgress: 1 },
  );
  assert.ok(Math.abs(at - (lastClip.start + lastClip.length) / timeline.total) < 1e-9);
});

test('a point on the bar maps to the line that covers it', () => {
  assert.equal(timelineClipAt(timeline, 0), timeline.clips[0]);
  assert.equal(timelineClipAt(timeline, 1), timeline.clips[timeline.clips.length - 1]);
  assert.equal(timelineClipAt(timeline, -3), timeline.clips[0]);
  for (const clip of timeline.clips) {
    const middle = (clip.start + clip.length / 2) / timeline.total;
    assert.equal(timelineClipAt(timeline, middle), clip);
  }
});

test('seeking keeps answers from questions before the target and drops the ones heard again', () => {
  const pointOf = (anchor) => {
    const clips = timeline.clips.filter((clip) => clip.audioGroupId === anchor.afterAudioGroupId);
    const lastClip = clips[clips.length - 1];
    return lastClip.start + lastClip.length;
  };
  const anchors = [...manifest.questionAnchors].sort((a, b) => pointOf(a) - pointOf(b));
  assert.ok(anchors.length >= 2);
  const outcomes = anchors.map((anchor) => ({ anchorId: anchor.id }));
  const [first, second] = anchors;

  // 두 번째 질문 바로 앞 대사로 옮기면 첫 질문 기록만 남는다.
  const beforeSecond = timeline.clips.filter((clip) => clip.audioGroupId === second.afterAudioGroupId).at(-1);
  const rewound = splitQuestionOutcomesAtClip(outcomes, manifest, timeline, beforeSecond);
  assert.deepEqual(rewound.kept.map((outcome) => outcome.anchorId), [first.id]);
  assert.equal(rewound.discarded.length, outcomes.length - 1);

  // 맨 처음으로 옮기면 다 버리고, 맨 끝 대사로 옮기면 그 앞 질문 기록은 다 남는다.
  assert.equal(splitQuestionOutcomesAtClip(outcomes, manifest, timeline, timeline.clips[0]).kept.length, 0);
  const lastClip = timeline.clips[timeline.clips.length - 1];
  const forward = splitQuestionOutcomesAtClip(outcomes, manifest, timeline, lastClip);
  assert.equal(forward.kept.length, anchors.filter((anchor) => pointOf(anchor) <= lastClip.start).length);
});
