import { Capacitor, registerPlugin } from '@capacitor/core';
import type { ActivityWork } from '@/entities/story-activity';

/** 태블릿 앱 안에 둔 인쇄 플러그인(android PrintPlugin.java, ios SceneDelegate.swift). */
const QstoryPrint = registerPlugin<{ printHtml(options: { html: string; name: string }): Promise<void> }>('QstoryPrint');

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch));

/** 활동 결과를 A4 한 장짜리 인쇄 화면으로 만든다. 그림은 http(s) 주소일 때만 싣는다. */
export function buildWorkPrintHtml(work: ActivityWork, owner: string): string {
  const image = work.imageUrl && /^https?:\/\//.test(work.imageUrl)
    ? `<img src="${escapeHtml(work.imageUrl)}" alt="">` : '';
  const paragraphs = work.body.split(/\n{2,}/).map(part => part.trim()).filter(Boolean)
    .map(part => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`).join('');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${escapeHtml(work.title)}</title>
<style>
@page { size: A4; margin: 16mm; }
body { font-family: Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; color: #2b2340; margin: 0; }
h1 { font-size: 26px; margin: 0 0 4px; }
.owner { color: #7a6aa8; font-size: 15px; margin: 0 0 18px; }
img { display: block; width: 100%; max-height: 120mm; object-fit: contain; border-radius: 12px; margin: 0 0 18px; }
p { font-size: 16px; line-height: 1.7; margin: 0 0 12px; white-space: normal; }
.foot { margin-top: 24px; color: #a59cc4; font-size: 12px; }
</style></head><body>
<h1>${escapeHtml(work.title)}</h1>${owner ? `<p class="owner">${escapeHtml(owner)}</p>` : ''}
${image}${paragraphs}<p class="foot">Q-Story</p></body></html>`;
}

function downloadText(work: ActivityWork, owner: string) {
  const url = URL.createObjectURL(new Blob([`${work.title}\n${owner}\n\n${work.body}\n\n${work.imageUrl ?? ''}`], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'qstory-activity.txt'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


/**
 * 결과 내려받기. 숨은 iframe에 그림과 글을 담은 인쇄 화면을 그리고 브라우저 인쇄창을 연다.
 * 인쇄창에서 "PDF로 저장"을 고르면 PDF로 남는다(리포트 인쇄와 같은 방식).
 * 태블릿 앱 WebView는 인쇄창을 못 열어서 같은 HTML을 네이티브 인쇄 플러그인에 넘긴다. 플러그인이 없는 예전 앱은 글 파일로 받는다.
 */
export function downloadActivityWork(work: ActivityWork, owner: string) {
  if (Capacitor.isNativePlatform()) {
    if (!Capacitor.isPluginAvailable('QstoryPrint')) { downloadText(work, owner); return; }
    QstoryPrint.printHtml({ html: buildWorkPrintHtml(work, owner), name: work.title || 'Q-Story' })
      .catch(() => downloadText(work, owner));
    return;
  }
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) { frame.remove(); downloadText(work, owner); return; }
  doc.open(); doc.write(buildWorkPrintHtml(work, owner)); doc.close();
  let printed = false;
  const print = () => {
    if (printed) return;
    printed = true;
    win.focus();
    win.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  const image = doc.querySelector('img');
  if (image && !image.complete) {
    image.addEventListener('load', print, { once: true });
    image.addEventListener('error', print, { once: true });
    setTimeout(print, 4000);
  } else {
    setTimeout(print, 50);
  }
}
