import { Capacitor, registerPlugin } from '@capacitor/core';
import type { ActivityWork } from '@/entities/story-activity';

/** 태블릿 앱 안에 둔 인쇄 플러그인(android PrintPlugin.java, ios SceneDelegate.swift). */
const QstoryPrint = registerPlugin<{ printHtml(options: { html: string; name: string }): Promise<void> }>('QstoryPrint');

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch));

/** 활동 결과의 그림과 글을 인쇄한다. 긴 글은 자르지 않고 다음 장으로 이어진다. */
export function buildWorkPrintHtml(work: ActivityWork, owner: string): string {
  const image = work.imageUrl && /^https?:\/\//.test(work.imageUrl)
    ? `<img src="${escapeHtml(work.imageUrl)}" alt="내 생각으로 만든 그림">` : '';
  const paragraphs = work.body.split(/\n{2,}/).map(part => part.trim()).filter(Boolean)
    .map(part => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`).join('');
  const paper = work.paper;
  const interviews = paper?.interviews.length ? `<h2>꼬마 기자의 인터뷰</h2>${paper.interviews.map((turn, index) =>
    `<section><h3>Q${index + 1}. ${escapeHtml(turn.question)}</h3><p>${escapeHtml(paper.guestName)}: ${escapeHtml(turn.answer)}</p></section>`).join('')}` : '';
  const thought = paper?.thought.trim() ? `<h2>기자의 생각 한마디</h2><p>${escapeHtml(paper.thought.trim())}</p>`
    : paper?.editorComment.trim() ? `<h2>편집장 한마디</h2><p>${escapeHtml(paper.editorComment.trim())}</p>` : '';
  const panels = work.panels?.length ? work.panels.map(panel =>
    `<section>${panel.imageUrl && /^https?:\/\//.test(panel.imageUrl) ? `<img src="${escapeHtml(panel.imageUrl)}" alt="">` : ''}<p>${escapeHtml(panel.text)}</p></section>`).join('') : '';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${escapeHtml(work.title)}</title>
<style>
@page { size: A4; margin: 16mm; }
body { font-family: 'NanumSquareRound', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; color: #2b2340; margin: 0; }
h1 { font-size: 26px; margin: 0 0 4px; }
.owner { color: #7a6aa8; font-size: 15px; margin: 0 0 18px; }
img { display: block; width: 100%; max-height: 100mm; object-fit: contain; border-radius: 12px; margin: 0 0 18px; break-inside: avoid; }
p { font-size: 16px; line-height: 1.7; margin: 0 0 12px; white-space: normal; overflow-wrap: anywhere; orphans: 3; widows: 3; }
h1 { overflow-wrap: anywhere; }
.foot { margin-top: 24px; color: #a59cc4; font-size: 12px; }
.print-help { padding: 16px; margin-bottom: 24px; background: #f4efff; }
button { font: inherit; padding: 10px 16px; cursor: pointer; }
@media print { .print-help { display: none; } }
</style></head><body>
<div class="print-help"><p>그림과 글을 PDF로 남기려면 인쇄 화면에서 ‘PDF로 저장’을 골라 주세요.</p><button onclick="window.print()">PDF로 저장 / 인쇄</button></div>
<h1>${escapeHtml(work.title)}</h1>${owner ? `<p class="owner">${escapeHtml(owner)}</p>` : ''}
${panels || `${image}${paragraphs}`}${interviews}${thought}<p class="foot">Q-Story</p></body></html>`;
}

function downloadPrintableHtml(work: ActivityWork, owner: string) {
  const url = URL.createObjectURL(new Blob([buildWorkPrintHtml(work, owner)], { type: 'text/html;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'qstory-activity.html'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  window.alert('PDF 저장을 바로 열지 못해 인쇄용 HTML 파일로 저장했어요. 인터넷에 연결된 브라우저에서 파일을 열어 PDF로 저장하거나 인쇄할 수 있어요.');
}


/**
 * 결과 내려받기. 숨은 iframe에 그림과 글을 담은 인쇄 화면을 그리고 브라우저 인쇄창을 연다.
 * 인쇄창에서 "PDF로 저장"을 고르면 PDF로 남는다(리포트 인쇄와 같은 방식).
 * 태블릿 앱 WebView는 같은 HTML을 네이티브 인쇄 플러그인에 넘긴다. 인쇄를 지원하지 않으면 같은 인쇄 문서를 HTML로 받는다.
 */
export function downloadActivityWork(work: ActivityWork, owner: string) {
  if (Capacitor.isNativePlatform()) {
    if (!Capacitor.isPluginAvailable('QstoryPrint')) { downloadPrintableHtml(work, owner); return; }
    QstoryPrint.printHtml({ html: buildWorkPrintHtml(work, owner), name: work.title || 'Q-Story' })
      .catch(() => downloadPrintableHtml(work, owner));
    return;
  }
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) { frame.remove(); downloadPrintableHtml(work, owner); return; }
  doc.open(); doc.write(buildWorkPrintHtml(work, owner)); doc.close();
  let printed = false;
  const print = () => {
    if (printed) return;
    printed = true;
    try { win.focus(); win.print(); }
    catch { downloadPrintableHtml(work, owner); }
    setTimeout(() => frame.remove(), 60_000);
  };
  // 느린 이미지도 준비된 뒤 인쇄한다. 4초 뒤 무조건 인쇄하던 경로는 그림이 빠진 PDF를 만들 수 있었다.
  const ready = Promise.all([...doc.querySelectorAll('img')].map(image => image.decode().then(() => true, () => false))).then(results => results.every(Boolean));
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true; frame.remove(); downloadPrintableHtml(work, owner);
  }, 20_000);
  void Promise.all([ready, doc.fonts.ready]).then(([imageReady]) => {
    if (timedOut) return;
    clearTimeout(timer);
    if (!imageReady) { frame.remove(); downloadPrintableHtml(work, owner); return; }
    print();
  });
}
