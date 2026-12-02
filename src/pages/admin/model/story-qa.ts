import { afterReadingKinds, hasPreReading, type StoryCatalogEntry } from '@/entities/story';

/** Match the activity-context names, including the existing fallback for older catalog responses. */
export function storyQaActivities(story: StoryCatalogEntry) {
  return [
    ...(hasPreReading(story) ? ['PRE_READING'] : []),
    ...(afterReadingKinds(story) ?? ['author', 'reporter', 'robot']).map(id => id.toUpperCase()),
  ];
}
