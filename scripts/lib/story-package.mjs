import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { parse as parseYaml } from 'yaml';

function fail(storyId, message) {
  throw new Error(`Story package ${storyId}: ${message}`);
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * assets.json is one list of records - {slug, category, file, integrity} - so a hash can never be
 * orphaned from the asset it covers and the shared directory prefix is written once. Callers still
 * need to look assets up by slug and by family, so those indexes are derived here rather than
 * being a second thing to keep in sync in the file.
 */
function indexAssets(storyId, assets) {
  const bySlug = new Map(assets.assets.map((asset) => [asset.slug, asset]));
  if (bySlug.size !== assets.assets.length) fail(storyId, 'duplicate asset slug');
  return {
    bySlug,
    artSlugs: assets.assets
      .filter((asset) => asset.category === 'SCENE_ART' || asset.category === 'BRANCH_ART')
      .map((asset) => asset.slug),
    branchArtByFamily: Object.fromEntries(
      assets.assets
        .filter((asset) => asset.category === 'BRANCH_ART' && asset.panel === 1)
        .map((asset) => [asset.familyId, asset.slug]),
    ),
  };
}

function parseTag(line) {
  const match = line.match(/^\[([^\]]+)\]$/);
  if (!match) return null;
  const parts = match[1].split('|').map((part) => part.trim());
  const attributes = {};
  for (const part of parts.slice(1)) {
    const index = part.indexOf('=');
    if (index > 0) {
      attributes[part.slice(0, index).trim()] = part.slice(index + 1).trim();
    }
  }
  return { raw: match[1], kind: parts[0], parts, attributes };
}

function parseSceneBlock(storyId, block) {
  const lines = block.trim().split('\n');
  const sceneTag = lines.map((line) => parseTag(line.trim())).find((tag) => tag?.kind === 'SCENE');
  const sceneId = sceneTag?.parts[1];
  const title = sceneTag?.attributes.title;
  if (!sceneId || !sceneId.startsWith(`${storyId}-`) || !title) {
    fail(storyId, `invalid SCENE tag ${sceneTag?.raw ?? 'missing'}`);
  }
  const scene = {
    id: sceneId,
    title,
    visuals: [],
    segments: [],
    questionSlots: [],
    anchors: [],
    rejoins: [],
    checkpointId: null,
  };
  let currentVisualId = null;
  let pendingUtterance = null;
  let pendingText = [];
  const flushUtterance = () => {
    if (!pendingUtterance) return;
    const texts = pendingText.map((line) => line.trim()).filter(Boolean);
    if (texts.length === 0) fail(storyId, `${sceneId} has an empty utterance`);
    for (const text of texts) {
      scene.segments.push({
        kind: 'utterance',
        visualId: currentVisualId,
        speaker: pendingUtterance.kind,
        role: pendingUtterance.parts[1] ?? 'FIXED',
        text,
      });
    }
    pendingUtterance = null;
    pendingText = [];
  };
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const tag = parseTag(line.trim());
    if (!tag) {
      if (pendingUtterance) pendingText.push(line);
      continue;
    }
    flushUtterance();
    if (tag.kind === 'SCENE') continue;
    if (tag.kind === 'VISUAL') {
      const visual = {
        id: tag.parts[1],
        assetId: tag.attributes.asset,
        mode: tag.attributes.mode,
        time: tag.attributes.time,
        location: tag.attributes.location,
        characters: tag.attributes.characters?.split(',').filter(Boolean),
        entryState: tag.attributes.entry,
        requiredAction: tag.attributes.action,
        exitState: tag.attributes.exit,
        exception: tag.attributes.exception ?? null,
      };
      if (
        !visual.id?.startsWith(`${storyId}-`) ||
        !visual.assetId ||
        !visual.mode ||
        !visual.time ||
        !visual.location ||
        !visual.characters?.length ||
        !visual.entryState ||
        !visual.requiredAction ||
        !visual.exitState
      ) {
        fail(storyId, `${sceneId} has an incomplete VISUAL contract`);
      }
      currentVisualId = visual.id;
      scene.visuals.push(visual);
      scene.segments.push({ kind: 'visual', ...visual });
      continue;
    }
    if (tag.kind === 'SYSTEM') {
      const action = tag.parts[1] ?? '';
      if (action.startsWith('INTERACTION:')) {
        const slot = action.split(':')[1];
        scene.questionSlots.push(slot);
        scene.segments.push({ kind: 'interaction', visualId: currentVisualId, slot });
      } else if (action === 'ANCHOR') {
        const id = tag.attributes.id;
        if (!id) fail(storyId, `${sceneId} has an ANCHOR without id`);
        scene.anchors.push(id);
        scene.segments.push({ kind: 'anchor', id });
      } else if (action.startsWith('REJOIN:')) {
        const slot = action.split(':')[1];
        const target = tag.attributes.target;
        if (!target) fail(storyId, `${sceneId} has a REJOIN without target`);
        scene.rejoins.push({ slot, target });
        scene.segments.push({ kind: 'rejoin', slot, target });
      } else if (action === 'CHECKPOINT') {
        const id = tag.parts[2];
        if (!id) fail(storyId, `${sceneId} has a CHECKPOINT without id`);
        scene.checkpointId = id;
        scene.segments.push({ kind: 'checkpoint', id });
      }
      continue;
    }
    if (tag.kind === 'TRACE') {
      scene.segments.push({ kind: 'trace', instruction: tag.parts.slice(1).join('|') });
      continue;
    }
    if (tag.kind === 'SFX') {
      scene.segments.push({ kind: 'sfx', visualId: currentVisualId, id: tag.parts[1] ?? 'unknown' });
      continue;
    }
    pendingUtterance = tag;
  }
  flushUtterance();
  if (!scene.visuals.length || !scene.checkpointId) {
    fail(storyId, `${sceneId} is missing visuals or checkpoint`);
  }
  return scene;
}

function parseFallbackBlock(storyId, block) {
  const lines = block.trim().split('\n');
  const fallbackTag = lines.map((line) => parseTag(line.trim())).find((tag) => tag?.kind === 'FALLBACK');
  const id = fallbackTag?.parts[1];
  if (!id) fail(storyId, 'fallback has no id');
  const fallback = {
    id,
    requires: fallbackTag.attributes.requires ?? null,
    segments: [],
    rejoin: null,
  };
  let currentVisualId = null;
  let pendingUtterance = null;
  let pendingText = [];
  const flushUtterance = () => {
    if (!pendingUtterance) return;
    const text = pendingText.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) fail(storyId, `${id} has an empty utterance`);
    fallback.segments.push({
      kind: 'utterance',
      visualId: currentVisualId,
      speaker: pendingUtterance.kind,
      role: pendingUtterance.parts[1] ?? 'FALLBACK',
      text,
    });
    pendingUtterance = null;
    pendingText = [];
  };
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const tag = parseTag(line.trim());
    if (!tag) {
      if (pendingUtterance) pendingText.push(line);
      continue;
    }
    flushUtterance();
    if (tag.kind === 'FALLBACK') continue;
    if (tag.kind === 'VISUAL') {
      const visual = {
        kind: 'visual',
        id: tag.parts[1],
        assetId: tag.attributes.asset,
        mode: tag.attributes.mode,
      };
      if (!visual.id || !visual.assetId || !visual.mode) {
        fail(storyId, `${id} has an incomplete VISUAL tag`);
      }
      currentVisualId = visual.id;
      fallback.segments.push(visual);
      continue;
    }
    if (tag.kind === 'SYSTEM' && tag.parts[1]?.startsWith('REJOIN:')) {
      const slot = tag.parts[1].split(':')[1];
      const target = tag.attributes.target;
      if (!target) fail(storyId, `${id} has a REJOIN without target`);
      fallback.rejoin = { slot, target };
      fallback.segments.push({ kind: 'rejoin', slot, target });
      continue;
    }
    if (tag.kind === 'TRACE') {
      fallback.segments.push({ kind: 'trace', instruction: tag.parts.slice(1).join('|') });
      continue;
    }
    if (tag.kind === 'SFX') {
      fallback.segments.push({ kind: 'sfx', visualId: currentVisualId, id: tag.parts[1] ?? 'unknown' });
      continue;
    }
    pendingUtterance = tag;
  }
  flushUtterance();
  if (!fallback.rejoin) fail(storyId, `${id} has no REJOIN`);
  return fallback;
}

function splitBlocks(text, kind) {
  return text
    .split(new RegExp(`(?=^\\[${kind}\\s*\\|)`, 'm'))
    .map((block) => block.trim())
    .filter((block) => block.startsWith(`[${kind}`));
}

async function readText(path) {
  return readFile(path, 'utf8');
}

export async function loadRegistry(appDirectory) {
  const path = join(appDirectory, 'content', 'registry.yaml');
  const registry = parseYaml(await readText(path));
  if (registry?.schemaVersion !== 1 || !Array.isArray(registry.stories)) {
    throw new Error('Invalid content/registry.yaml');
  }
  const storyIds = new Set(registry.stories.map((entry) => entry.storyId));
  const slugs = new Set(registry.stories.map((entry) => entry.slug));
  if (
    storyIds.size !== registry.stories.length ||
    slugs.size !== registry.stories.length ||
    !storyIds.has(registry.defaultBetaStoryId)
  ) {
    throw new Error('Content registry has duplicate ids/slugs or an invalid default story.');
  }
  const storage = registry.assetStorage;
  if (
    !/^https:\/\/[^/]+\/storage\/v1\/object\/public$/.test(storage?.publicBaseUrl ?? '') ||
    !storage.imageBucket ||
    !storage.audioBucket
  ) {
    throw new Error(
      'content/registry.yaml assetStorage needs publicBaseUrl (.../storage/v1/object/public), imageBucket, audioBucket.',
    );
  }
  return registry;
}

const IMAGE_CATEGORIES = new Set(['SCENE_ART', 'BRANCH_ART']);
const AUDIO_CATEGORIES = new Set(['NARRATION', 'BRIDGE']);

/** Bucket an asset category lives in - the same split the backend's StoryAssetUrls makes. */
export function assetBucketFor(registry, category) {
  if (IMAGE_CATEGORIES.has(category)) return registry.assetStorage.imageBucket;
  if (AUDIO_CATEGORIES.has(category)) return registry.assetStorage.audioBucket;
  throw new Error(`Unknown asset category ${category}`);
}

/** Public URL the app fetches an asset from: <publicBaseUrl>/<bucket>/<slug>/<file>. */
export function publicAssetUrl(registry, slug, asset) {
  return `${registry.assetStorage.publicBaseUrl}/${assetBucketFor(registry, asset.category)}/${slug}/${asset.file}`;
}

/**
 * The Phase 2 three-stage pipeline's prompts (safety_scope_gate/route_classifier/content_generator),
 * optional on a prompt file so stories naming a single-call-era policy without stages don't break.
 * When present it must name exactly the three stages, each with a non-empty `system` string list
 * and an `examples` list of {input, output} objects - mirroring the shape
 * StoryImportService.importRoutePromptStages/upsertStage expects byte-for-byte.
 */
function validateStages(version, stages) {
  if (stages === undefined) return undefined;
  if (!isPlainObject(stages)) {
    throw new Error(`Prompt ${version}: stages must be an object`);
  }
  const keys = Object.keys(stages);
  if (keys.length !== 3 || !['safety', 'classifier', 'generator'].every((key) => keys.includes(key))) {
    throw new Error(`Prompt ${version}: stages must have exactly safety, classifier, generator`);
  }
  for (const [stageName, stage] of Object.entries(stages)) {
    if (!isPlainObject(stage)) {
      throw new Error(`Prompt ${version}: stages.${stageName} must be an object`);
    }
    if (!Array.isArray(stage.system) || stage.system.length === 0) {
      throw new Error(`Prompt ${version}: stages.${stageName}.system must be a non-empty list`);
    }
    if (stage.system.some((line) => typeof line !== 'string' || !line.trim())) {
      throw new Error(`Prompt ${version}: stages.${stageName}.system has an empty line`);
    }
    if (!Array.isArray(stage.examples)) {
      throw new Error(`Prompt ${version}: stages.${stageName}.examples must be a list`);
    }
    for (const example of stage.examples) {
      if (!isPlainObject(example) || !isPlainObject(example.input) || !isPlainObject(example.output)) {
        throw new Error(`Prompt ${version}: stages.${stageName}.examples entries need input and output objects`);
      }
    }
  }
  return stages;
}

/**
 * Route policies, keyed by the version a story's route-context.yaml names. Loaded separately from
 * stories because one policy can serve several stories.
 */
export async function loadPrompts(appDirectory, registry) {
  registry ??= await loadRegistry(appDirectory);
  const prompts = [];
  for (const entry of registry.prompts ?? []) {
    const parsed = parseYaml(
      await readText(join(appDirectory, 'content', 'prompts', entry.file)),
    );
    if (parsed?.schemaVersion !== 1 || parsed.version !== entry.version) {
      throw new Error(`Prompt ${entry.version}: registry and file disagree`);
    }
    for (const field of ['system', 'instruction']) {
      if (!Array.isArray(parsed[field]) || parsed[field].length === 0) {
        throw new Error(`Prompt ${entry.version}: ${field} must be a non-empty list`);
      }
      if (parsed[field].some((line) => typeof line !== 'string' || !line.trim())) {
        throw new Error(`Prompt ${entry.version}: ${field} has an empty line`);
      }
    }
    const stages = validateStages(entry.version, parsed.stages);
    prompts.push({
      version: parsed.version,
      system: parsed.system,
      instruction: parsed.instruction,
      ...(stages ? { stages } : {}),
    });
  }
  const versions = new Set(prompts.map((prompt) => prompt.version));
  if (versions.size !== prompts.length) throw new Error('Duplicate prompt version in registry');
  return prompts;
}

/**
 * content/language-rules.yaml (playbook §2.4) - GLOBAL scope only for now, shared by every story.
 * A per-story override (scope: <storyId> in content/stories/<slug>/language-rules.yaml) is a
 * documented future extension, not implemented here - only one global file is loaded today.
 */
export async function loadLanguageRules(appDirectory) {
  const path = join(appDirectory, 'content', 'language-rules.yaml');
  const rules = parseYaml(await readText(path));
  if (rules?.schemaVersion !== 1 || rules.scope !== 'GLOBAL') {
    throw new Error('content/language-rules.yaml must be schemaVersion 1, scope GLOBAL');
  }
  if (!Array.isArray(rules.bannedWords)) {
    throw new Error('language-rules.bannedWords must be a list');
  }
  const words = new Set();
  for (const entry of rules.bannedWords) {
    if (!entry.word || !entry.replacement) {
      throw new Error('language-rules.bannedWords entries need word and replacement');
    }
    if (words.has(entry.word)) throw new Error(`language-rules has a duplicate banned word: ${entry.word}`);
    words.add(entry.word);
  }
  const { maxSentenceLength, recommendedRange } = rules;
  if (!Number.isInteger(maxSentenceLength) || maxSentenceLength <= 0) {
    throw new Error('language-rules.maxSentenceLength must be a positive integer');
  }
  if (
    !Number.isInteger(recommendedRange?.min) ||
    !Number.isInteger(recommendedRange?.max) ||
    recommendedRange.min <= 0 ||
    recommendedRange.min >= recommendedRange.max ||
    recommendedRange.max > maxSentenceLength
  ) {
    throw new Error('language-rules.recommendedRange must be a valid min<max<=maxSentenceLength range');
  }
  if (!rules.onomatopoeiaPolicy) {
    throw new Error('language-rules.onomatopoeiaPolicy is required');
  }
  return rules;
}

export async function loadStoryPackage(appDirectory, entry, { rewriteIntegrity = false } = {}) {
  const directory = join(appDirectory, 'content', 'stories', entry.slug);
  const names = [
    'story.yaml',
    'script.qstory',
    'route-context.yaml',
    'fallbacks.qstory',
    'cast.yaml',
    'assets.json',
    'evaluation.jsonl',
    'report-copy.yaml',
    'release.yaml',
    'qa-contract.yaml',
    'references/packs.yaml',
    'personas.yaml',
    'discussion-bank.yaml',
    'visual-provenance.yaml',
  ];
  const values = await Promise.all(names.map((name) => readText(join(directory, name))));
  const byName = Object.fromEntries(names.map((name, index) => [name, values[index]]));
  const story = parseYaml(byName['story.yaml']);
  const routeContext = parseYaml(byName['route-context.yaml']);
  const cast = parseYaml(byName['cast.yaml']);
  const assets = JSON.parse(byName['assets.json']);
  if (assets?.schemaVersion !== 2) fail(entry.storyId, 'assets.json must be schemaVersion 2');
  const reportCopy = parseYaml(byName['report-copy.yaml']);
  const release = parseYaml(byName['release.yaml']);
  const qaContract = parseYaml(byName['qa-contract.yaml']);
  const references = parseYaml(byName['references/packs.yaml']);
  const personas = parseYaml(byName['personas.yaml']);
  const discussionBank = parseYaml(byName['discussion-bank.yaml']);
  const visualProvenance = parseYaml(byName['visual-provenance.yaml']);
  if (story?.storyId !== entry.storyId || story?.slug !== entry.slug) {
    fail(entry.storyId, 'registry and story.yaml do not match');
  }
  for (const [label, value] of Object.entries({
    routeContext, cast, assets, reportCopy, release, qaContract, references,
    personas, discussionBank, visualProvenance,
  })) {
    if (value?.storyId !== story.storyId) fail(story.storyId, `${label} storyId does not match`);
  }
  // rewriteIntegrity (`--fix`) recomputes the hashes instead of comparing them.
  for (const asset of assets.assets) {
    // assets.json paths are relative to the app directory: assets/story/<slug>/... is the source
    // tree the upload script reads from; it is not part of the Vite bundle. Audio originals are not
    // kept in the repo (the Supabase bucket is the only copy; assets.json carries the sha256
    // recorded at upload time), so a file that is not on disk is skipped in both modes.
    const onDisk = join(appDirectory, `${assets.root}${asset.file}`);
    if (!existsSync(onDisk)) continue;
    const actual = `sha256-${createHash('sha256')
      .update(await readFile(onDisk))
      .digest('base64')}`;
    if (rewriteIntegrity) {
      asset.integrity = actual;
    } else if (asset.integrity !== actual) {
      fail(story.storyId, `integrity mismatch for ${asset.slug}`);
    }
  }
  if (rewriteIntegrity) {
    await writeFile(
      join(directory, 'assets.json'),
      `${JSON.stringify(assets, null, 2)}\n`,
    );
  }
  const scenes = splitBlocks(byName['script.qstory'], 'SCENE').map((block) =>
    parseSceneBlock(story.storyId, block),
  );
  const fallbacks = splitBlocks(byName['fallbacks.qstory'], 'FALLBACK').map((block) =>
    parseFallbackBlock(story.storyId, block),
  );
  const digest = createHash('sha256')
    .update(values.join('\n---\n'))
    .digest('hex');
  const source = {
    entry,
    directory,
    story,
    routeContext,
    cast,
    assets,
    reportCopy,
    release,
    qaContract,
    references,
    personas,
    discussionBank,
    visualProvenance,
    evaluation: JSON.parse(byName['evaluation.jsonl'].trim()),
    scenes,
    fallbacks,
    digest,
  };
  validateStoryPackage(source);
  return source;
}

/**
 * qa-contract.yaml states, per action family, where it rejoins and how many pictures it shows;
 * this checks it against the fallbacks it describes.
 */
function validateQaContract(source) {
  const { storyId } = source.story;
  const families = source.qaContract?.families ?? {};
  const byId = new Map(source.fallbacks.map((family) => [family.id, family]));
  for (const [familyId, expected] of Object.entries(families)) {
    const family = byId.get(familyId);
    if (!family) fail(storyId, `qa-contract names unknown family ${familyId}`);
    if (expected.expectedRejoin !== family.rejoin?.target) {
      fail(
        storyId,
        `qa-contract expects ${familyId} to rejoin at ${expected.expectedRejoin}, fallbacks say ${family.rejoin?.target}`,
      );
    }
    if (expected.slot !== family.rejoin?.slot) {
      fail(storyId, `qa-contract puts ${familyId} in slot ${expected.slot}, fallbacks say ${family.rejoin?.slot}`);
    }
    const visualCount = family.segments.filter((segment) => segment.kind === 'visual').length;
    if (expected.expectedVisualCount !== visualCount) {
      fail(
        storyId,
        `qa-contract expects ${familyId} to show ${expected.expectedVisualCount} visuals, fallbacks show ${visualCount}`,
      );
    }
  }
  const missing = [...byId.keys()].filter((familyId) => !(familyId in families));
  if (missing.length > 0) fail(storyId, `qa-contract is missing families: ${missing.join(', ')}`);
}

/**
 * personas.yaml (playbook §2.3) - one persona per cast tag, 1:1 with cast.yaml (same pattern as
 * report-copy.anchors being 1:1 with route-context.anchors below). knowledgeBoundary is the ⭐
 * non-negotiable field the playbook calls out - required present even when its lists are empty,
 * because future features (§4 상시 질문/§5.2 인물과 대화) read it to avoid spoilers.
 */
function validatePersonas(source) {
  const { storyId } = source.story;
  const castTags = new Set(Object.keys(source.cast.speakers ?? {}));
  const personaEntries = Object.entries(source.personas?.personas ?? {});
  const personaTags = new Set(personaEntries.map(([tag]) => tag));
  if (personaTags.size !== castTags.size || ![...castTags].every((tag) => personaTags.has(tag))) {
    fail(storyId, 'personas must have exactly one entry per cast tag');
  }
  for (const [tag, persona] of personaEntries) {
    const speaker = source.cast.speakers[tag];
    if (persona.speakerId !== speaker.speakerId) {
      fail(storyId, `persona ${tag} speakerId does not match cast.yaml`);
    }
    if ((persona.samePersonKey ?? null) !== (speaker.samePersonKey ?? null)) {
      fail(storyId, `persona ${tag} samePersonKey does not match cast.yaml`);
    }
    if (
      !persona.role ||
      !persona.ageBand ||
      !Array.isArray(persona.personality?.traits) || persona.personality.traits.length === 0 ||
      !persona.personality?.oneLiner ||
      !Array.isArray(persona.speechStyle?.endings) || persona.speechStyle.endings.length === 0 ||
      !Array.isArray(persona.speechStyle?.catchphrases) ||
      !persona.speechStyle?.sentenceLengthBias ||
      !Array.isArray(persona.emotionRange?.allowed) || persona.emotionRange.allowed.length === 0 ||
      !persona.emotionRange?.capNote ||
      !Array.isArray(persona.voiceTexture) || persona.voiceTexture.length === 0 ||
      !Array.isArray(persona.appearanceFacts) ||
      !Array.isArray(persona.relationships) ||
      !isPlainObject(persona.knowledgeBoundary) ||
      !Array.isArray(persona.knowledgeBoundary.knows) ||
      !Array.isArray(persona.knowledgeBoundary.doesNotKnow) ||
      !Array.isArray(persona.knowledgeBoundary.neverRevealsFirst)
    ) {
      fail(storyId, `persona ${tag} is missing a required field`);
    }
    for (const relationship of persona.relationships) {
      if (!castTags.has(relationship.with)) {
        fail(storyId, `persona ${tag} has a relationship with unknown cast tag ${relationship.with}`);
      }
    }
  }
}

/** discussion-bank.yaml (playbook §5.1) - 3~5 topics grounded in real scenes/assets. */
function validateDiscussionBank(source) {
  const { storyId } = source.story;
  const sceneIds = new Set(source.scenes.map((scene) => scene.id));
  const { bySlug: assetBySlug } = indexAssets(storyId, source.assets);
  const topics = source.discussionBank?.topics ?? [];
  if (!Array.isArray(topics) || topics.length < 3) {
    fail(storyId, 'discussion bank needs at least 3 topics');
  }
  const ids = new Set();
  for (const topic of topics) {
    if (!topic.id?.startsWith(`${storyId}-`)) fail(storyId, `discussion topic ${topic.id} has an invalid id`);
    if (ids.has(topic.id)) fail(storyId, `duplicate discussion topic id ${topic.id}`);
    ids.add(topic.id);
    if (!topic.statement || !topic.ageHint) fail(storyId, `discussion topic ${topic.id} is missing statement/ageHint`);
    if (!(topic.relatedSceneIds ?? []).every((id) => sceneIds.has(id))) {
      fail(storyId, `discussion topic ${topic.id} references an unknown scene`);
    }
    if (!(topic.relatedAssetIds ?? []).every((slug) => assetBySlug.has(slug))) {
      fail(storyId, `discussion topic ${topic.id} references an unregistered asset`);
    }
    if (topic.safetyBoundary?.noForcedAnswer !== true || topic.safetyBoundary?.respectChildOpinion !== true) {
      fail(storyId, `discussion topic ${topic.id} must keep both safety-boundary flags true`);
    }
  }
}

/**
 * visual-provenance.yaml (playbook 대원칙 "재현 가능성") - every record must point at a real
 * registered image asset, and must either carry real generation facts (status RECOVERED) or
 * honestly explain why it can't (LOST/UNKNOWN + note). Coverage of every existing image is NOT
 * enforced here: HG shipped before this file existed and some of its early art has no recoverable
 * prompt (see the file's own header comment) - forcing 100% coverage would only pressure someone
 * into fabricating a fake prompt, which defeats the principle this file exists to serve. New assets
 * going forward are expected to be RECOVERED from day one; that's a process norm, not something
 * this validator can check from content files alone.
 */
function validateVisualProvenance(source) {
  const { storyId } = source.story;
  const { bySlug: assetBySlug } = indexAssets(storyId, source.assets);
  const records = source.visualProvenance?.records ?? [];
  if (!Array.isArray(records)) fail(storyId, 'visual-provenance.records must be a list');
  const seenSlugs = new Set();
  const validStatuses = new Set(['RECOVERED', 'LOST', 'UNKNOWN']);
  for (const record of records) {
    if (!assetBySlug.has(record.assetSlug)) {
      fail(storyId, `visual-provenance references unregistered asset ${record.assetSlug}`);
    }
    if (seenSlugs.has(record.assetSlug)) fail(storyId, `duplicate visual-provenance record for ${record.assetSlug}`);
    seenSlugs.add(record.assetSlug);
    if (!validStatuses.has(record.status)) {
      fail(storyId, `visual-provenance ${record.assetSlug} has an invalid status`);
    }
    if (record.status === 'RECOVERED') {
      if (!record.prompt || !record.model || !record.inputHash || !record.generatedAt) {
        fail(storyId, `visual-provenance ${record.assetSlug} is RECOVERED but missing prompt/model/inputHash/generatedAt`);
      }
    } else if (!record.note) {
      fail(storyId, `visual-provenance ${record.assetSlug} is ${record.status} but has no note explaining why`);
    }
  }
}

function validateStoryPackage(source) {
  const { bySlug: assetBySlug, artSlugs, branchArtByFamily } = indexAssets(
    source.story.storyId,
    source.assets,
  );
  validateQaContract(source);
  validatePersonas(source);
  validateDiscussionBank(source);
  validateVisualProvenance(source);
  const { story, scenes, fallbacks, routeContext, cast, assets, reportCopy, release, references } = source;
  const sceneIds = new Set(scenes.map((scene) => scene.id));
  if (sceneIds.size !== scenes.length || !sceneIds.has(story.entrySceneId) || !sceneIds.has(story.endingSceneId)) {
    fail(story.storyId, 'scene ids are duplicated or entry/ending scene is missing');
  }
  const visuals = scenes.flatMap((scene) => scene.visuals);
  for (const scene of scenes) {
    if (
      !scene.checkpointId?.startsWith(`${story.storyId}-`) ||
      !scene.anchors.every((id) => id.startsWith(`${story.storyId}-`)) ||
      !scene.rejoins.every((rejoin) =>
        rejoin.target.startsWith(`${story.storyId}-`),
      )
    ) {
      fail(story.storyId, `${scene.id} contains an invalid prefixed id`);
    }
  }
  const visualIds = new Set(visuals.map((visual) => visual.id));
  const visualAssetIds = new Set(visuals.map((visual) => visual.assetId));
  if (visualIds.size !== visuals.length || visualAssetIds.size !== visuals.length) {
    fail(story.storyId, 'fixed visual ids and assets must be one-to-one');
  }
  for (const visual of visuals) {
    if (!assetBySlug.has(visual.assetId)) fail(story.storyId, `unregistered image ${visual.assetId}`);
  }
  // The reverse of the check above: art that is declared, hashed, and uploaded to storage but that
  // no scene or fallback ever draws.
  const referencedImages = new Set([
    ...visuals.map((visual) => visual.assetId),
    ...Object.values(branchArtByFamily),
    ...fallbacks.flatMap((family) =>
      family.segments.filter((segment) => segment.kind === 'visual').map((segment) => segment.assetId),
    ),
    // 질문 초대 시도 장면의 배경 그림(story.yaml attemptBackdrops) - 아래에서 형식을 확인한다.
    ...Object.values(story.attemptBackdrops ?? {}).flatMap((backdrops) =>
      Array.isArray(backdrops) ? backdrops.map((backdrop) => backdrop?.id) : [],
    ),
  ]);
  const unusedImages = artSlugs.filter((slug) => !referencedImages.has(slug));
  if (unusedImages.length > 0) {
    fail(story.storyId, `image assets declared but never shown: ${unusedImages.join(', ')}`);
  }
  for (const asset of assets.assets) {
    if (!/^sha256-[A-Za-z0-9+/]+={0,2}$/.test(asset.integrity ?? '')) {
      fail(story.storyId, `missing integrity for ${asset.slug}`);
    }
  }
  const declaredRejoins = new Set(
    scenes.flatMap((scene) => [
      ...scene.anchors,
      ...scene.rejoins.map((rejoin) => rejoin.target),
    ]),
  );
  const anchorEntries = Object.entries(routeContext.anchors ?? {});
  const slotMap = new Map(anchorEntries.map(([id, anchor]) => [anchor.slot, { id, ...anchor }]));
  const usedSlots = new Set(scenes.flatMap((scene) => scene.questionSlots));
  if (usedSlots.size !== anchorEntries.length) {
    fail(story.storyId, 'route anchors and interaction slots are not one-to-one');
  }
  for (const scene of scenes) {
    for (const slot of scene.questionSlots) {
      const anchor = slotMap.get(slot);
      if (!anchor || anchor.sceneId !== scene.id) fail(story.storyId, `interaction ${slot} has no matching route context`);
    }
  }
  const fallbackIds = new Set(fallbacks.map((fallback) => fallback.id));
  if (fallbackIds.size !== fallbacks.length) fail(story.storyId, 'fallback ids are duplicated');
  const castEntries = Object.entries(cast.speakers ?? {});
  const speakerIds = new Set(castEntries.map(([, speaker]) => speaker.speakerId));
  if (![...speakerIds].every((id) => id.startsWith(`${story.storyId}-`))) {
    fail(story.storyId, 'cast contains an invalid story prefix');
  }
  // 꼬마 기자 인물 고르기 카드 값(BE 115 · 117). 서버 임포트가 그대로 읽는다.
  for (const [tag, speaker] of castEntries) {
    if (speaker.mainCharacter !== undefined && typeof speaker.mainCharacter !== 'boolean') {
      fail(story.storyId, `cast ${tag} mainCharacter must be true or false`);
    }
    if (speaker.intro !== undefined && (typeof speaker.intro !== 'string' || !speaker.intro.trim() || speaker.intro.trim().length > 80)) {
      fail(story.storyId, `cast ${tag} intro must be text within 80 characters`);
    }
  }
  const speakerTags = new Set(castEntries.map(([tag]) => tag));
  for (const segment of [...scenes, ...fallbacks].flatMap((item) => item.segments)) {
    if (segment.kind === 'utterance' && !speakerTags.has(segment.speaker)) {
      fail(story.storyId, `unknown speaker tag ${segment.speaker}`);
    }
    if (segment.kind === 'visual' && !assetBySlug.has(segment.assetId)) {
      fail(story.storyId, `unregistered image ${segment.assetId}`);
    }
  }
  for (const fallback of fallbacks) {
    if (!declaredRejoins.has(fallback.rejoin.target)) {
      fail(story.storyId, `${fallback.id} references unknown rejoin ${fallback.rejoin.target}`);
    }
  }
  for (const [anchorId, anchor] of anchorEntries) {
    if (!anchorId.startsWith(`${story.storyId}-`) || !sceneIds.has(anchor.sceneId)) {
      fail(story.storyId, `invalid anchor ${anchorId}`);
    }
    if (!speakerIds.has(anchor.primarySpeakerId) || !anchor.allowedSpeakerIds?.every((id) => speakerIds.has(id))) {
      fail(story.storyId, `${anchorId} references an unknown speaker`);
    }
    if (!Array.isArray(anchor.actionFamilies)) fail(story.storyId, `${anchorId} actionFamilies must be a list`);
    const familyIds = new Set(anchor.actionFamilies.map((family) => family.id));
    // 기본 분기는 선택이다 - 없으면(null) 질문만 하거나 연결이 실패했을 때 기본 이야기로 이어 간다.
    // 행동 분기가 하나도 없는 질문 지점(대화만 하는 지점)은 기본 분기를 둘 수 없다.
    if (
      anchor.defaultFallbackFamilyId != null &&
      !familyIds.has(anchor.defaultFallbackFamilyId)
    ) {
      fail(story.storyId, `${anchorId} default fallback is not allowed`);
    }
    if (anchor.liveBranchGeneration !== undefined && typeof anchor.liveBranchGeneration !== 'boolean') {
      fail(story.storyId, `${anchorId} liveBranchGeneration must be true or false`);
    }
    if (anchor.concernChoice != null) {
      const choiceIds = anchor.concernChoice.familyIds ?? [];
      if (choiceIds.length !== 3 || choiceIds.some((id) => !familyIds.has(id))) {
        fail(story.storyId, `${anchorId} concernChoice needs three of its own families`);
      }
    }
    if (!declaredRejoins.has(anchor.defaultRejoinAt)) {
      fail(story.storyId, `${anchorId} default rejoin is not declared`);
    }
    for (const familyId of familyIds) {
      if (!fallbackIds.has(familyId)) fail(story.storyId, `${anchorId} family ${familyId} has no fallback`);
      const fallback = fallbacks.find((candidate) => candidate.id === familyId);
      if (fallback?.rejoin.slot !== anchor.slot) {
        fail(story.storyId, `${familyId} rejoins through the wrong slot`);
      }
      const family = anchor.actionFamilies.find((candidate) => candidate.id === familyId);
      if (family.branchAssetId && branchArtByFamily[familyId] !== family.branchAssetId) {
        fail(story.storyId, `${familyId} family asset is not registered`);
      }
    }
  }
  const declaredFamilyIds = new Set(
    anchorEntries.flatMap(([, anchor]) =>
      anchor.actionFamilies.map((family) => family.id),
    ),
  );
  // Q-31 그레텔 대화: 장면별 줄거리와 질문 초대 도움 단계(선택). 있는 장면·질문 지점만 가리키게 한다.
  for (const sceneId of Object.keys(story.sceneSynopses ?? {})) {
    if (!sceneIds.has(sceneId)) fail(story.storyId, `sceneSynopses names unknown scene ${sceneId}`);
  }
  // 그레텔 "생각 중" 채움말(선택) - 미리 녹음해 dialogue-thinking-<번호>로 재생하므로 짧은 문장만 받는다.
  if (story.thinkingFillers !== undefined) {
    const fillers = story.thinkingFillers;
    if (!Array.isArray(fillers) || fillers.length === 0 || fillers.some((line) => typeof line !== 'string' || !line.trim() || line.length > 20)) {
      fail(story.storyId, 'thinkingFillers must be a non-empty list of short lines (20 chars or fewer)');
    }
  }
  for (const [anchorId, help] of Object.entries(story.inviteHelp ?? {})) {
    const anchor = routeContext.anchors?.[anchorId];
    if (!anchor) fail(story.storyId, `inviteHelp names unknown anchor ${anchorId}`);
    if (!Array.isArray(help.steps) || help.steps.length === 0 || help.steps.some((step) => typeof step !== 'string' || !step.trim())) {
      fail(story.storyId, `inviteHelp ${anchorId} needs non-empty steps`);
    }
    const anchorFamilyIds = new Set(anchor.actionFamilies.map((family) => family.id));
    for (const suggestion of help.suggestions ?? []) {
      if (!suggestion.label || !anchorFamilyIds.has(suggestion.familyId)) {
        fail(story.storyId, `inviteHelp ${anchorId} suggests ${suggestion.familyId}, which is not one of its families`);
      }
    }
  }
  // 질문 초대 시도 장면 배경 그림 후보(선택) - 질문 지점별로, 그림 slug와 AI가 고를 때 읽는 "무엇이 막혔는지" 설명.
  // 서버가 후보 id를 그대로 고를 수 있는 값으로 쓰므로 id 형식·길이를 서버(DialogueInput.backdrops)와 맞춘다.
  if (story.attemptBackdrops !== undefined) {
    if (!isPlainObject(story.attemptBackdrops)) fail(story.storyId, 'attemptBackdrops must be a map of anchor id to a list');
    const seenBackdropIds = new Set();
    for (const [anchorId, backdrops] of Object.entries(story.attemptBackdrops)) {
      if (!routeContext.anchors?.[anchorId]) fail(story.storyId, `attemptBackdrops names unknown anchor ${anchorId}`);
      if (!Array.isArray(backdrops) || backdrops.length === 0 || backdrops.length > 8) {
        fail(story.storyId, `attemptBackdrops ${anchorId} needs 1 to 8 backdrops`);
      }
      for (const backdrop of backdrops) {
        const id = backdrop?.id;
        if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(id) || id === 'none') {
          fail(story.storyId, `attemptBackdrops ${anchorId} has an invalid id ${id}`);
        }
        if (seenBackdropIds.has(id)) fail(story.storyId, `attemptBackdrops ${id} is listed twice`);
        seenBackdropIds.add(id);
        const asset = assetBySlug.get(id);
        if (!asset || !IMAGE_CATEGORIES.has(asset.category)) {
          fail(story.storyId, `attemptBackdrops ${id} is not a registered image`);
        }
        if (typeof backdrop.description !== 'string' || !backdrop.description.trim() || backdrop.description.length > 120) {
          fail(story.storyId, `attemptBackdrops ${id} needs a description of 120 characters or fewer`);
        }
      }
    }
  }
  for (const [anchorId, anchor] of anchorEntries) {
    for (const family of anchor.actionFamilies) {
      const prerequisites = family.requiresPriorFamilyIds ?? [];
      if (
        !Array.isArray(prerequisites) ||
        prerequisites.some(
          (familyId) =>
            familyId === family.id || !declaredFamilyIds.has(familyId),
        )
      ) {
        fail(
          story.storyId,
          `${anchorId} family ${family.id} has an invalid prior-family requirement`,
        );
      }
    }
  }
  if (
    declaredFamilyIds.size !== fallbackIds.size ||
    ![...fallbackIds].every((id) => declaredFamilyIds.has(id))
  ) {
    fail(story.storyId, 'fallback families contain missing or orphan ids');
  }
  if (
    !reportCopy.anchors ||
    !anchorEntries.every(([anchorId]) => reportCopy.anchors[anchorId]) ||
    Object.keys(reportCopy.anchors ?? {}).length !== anchorEntries.length ||
    release.availability !== source.entry.availability
  ) {
    fail(story.storyId, 'report copy or release availability is invalid');
  }
  // 이야기별 리포트 메타데이터(선택) - 없으면 앱이 라우트 종류/이야기 제목으로 일반 문구를 만든다.
  const isNonEmptyText = (value) => typeof value === 'string' && value.trim().length > 0;
  if (reportCopy.strategyByFamily !== undefined) {
    if (!isPlainObject(reportCopy.strategyByFamily)) {
      fail(story.storyId, 'report copy strategyByFamily must be a map of family id to label');
    }
    for (const [familyId, label] of Object.entries(reportCopy.strategyByFamily)) {
      if (!declaredFamilyIds.has(familyId)) {
        fail(story.storyId, `report copy strategyByFamily names unknown family ${familyId}`);
      }
      if (!isNonEmptyText(label)) {
        fail(story.storyId, `report copy strategyByFamily.${familyId} must be a non-empty label`);
      }
    }
  }
  if (reportCopy.defaultFollowUpQuestion !== undefined && !isNonEmptyText(reportCopy.defaultFollowUpQuestion)) {
    fail(story.storyId, 'report copy defaultFollowUpQuestion must be non-empty text');
  }
  if (
    reportCopy.companionChat !== undefined &&
    !(isNonEmptyText(reportCopy.companionChat?.title) && isNonEmptyText(reportCopy.companionChat?.description))
  ) {
    fail(story.storyId, 'report copy companionChat needs a title and a description');
  }
  const packs = references.packs ?? {};
  if (!Object.values(packs).every((ids) => Array.isArray(ids) && ids.length > 0)) {
    fail(story.storyId, 'reference packs must be non-empty');
  }
  if (!release.approvals?.automated || !release.approvals?.editorial || !release.approvals?.safety) {
    fail(story.storyId, 'required automated/editorial/safety approvals are missing');
  }
  return source;
}

export function generatedStoryContent(source) {
  return {
    schemaVersion: 1,
    source: {
      package: `content/stories/${source.story.slug}`,
      digest: source.digest,
    },
    story: {
      id: source.story.storyId,
      title: source.story.title,
      contentVersion: source.story.contentVersion,
    },
    scenes: source.scenes,
    fallbacks: source.fallbacks,
  };
}
