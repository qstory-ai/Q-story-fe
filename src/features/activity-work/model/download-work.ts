import type { ActivityWork } from '@/entities/story-activity';
export function downloadActivityWork(work: ActivityWork, owner: string) {
  const url = URL.createObjectURL(new Blob([`${work.title}\n${owner}\n\n${work.body}\n\n${work.imageUrl ?? ''}`], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'qstory-activity.txt'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
