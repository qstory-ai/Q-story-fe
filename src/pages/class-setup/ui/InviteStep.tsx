import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import QRCode from 'qrcode';

import { borderWidth, radius, semanticColors, space, textStyles, webColors as W } from '@/shared/ui';
import type { ClassResponse } from '@/entities/auth';
import { classInviteLink } from '@/features/invite-issue';
import { ClassLinkButton, ClassLinkCard, ClassLinkStage, copyToClipboard, useClassLinkCompact } from '@/widgets/class-link';


import { guardianNotice } from '../model/guardian-notice';

const L = semanticColors.light;

/**
 * CLS-04 보호자님께 안내를 보내 주세요 - 안내문 미리보기와 보내는 방법(전체 복사·링크 복사·QR 인쇄·공유).
 * 카카오톡 공유는 카카오 SDK 대신 기기 공유 창(navigator.share)을 연다. 공유 창이 없으면 안내문을 복사한다.
 */
export function InviteStep({
  classGroup,
  teacherName,
  onBack,
  onDone,
}: {
  classGroup: ClassResponse;
  teacherName: string | null;
  onBack: () => void;
  onDone: () => void;
}) {
  const compact = useClassLinkCompact();
  const [notice, setNotice] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const code = classGroup.archivedAt ? null : classGroup.joinCode;
  const link = code ? classInviteLink(code) : null;
  const text = code && link ? guardianNotice({ className: classGroup.name, joinCode: code, link, teacherName }) : null;

  useEffect(() => {
    if (!qr) return;
    // QR이 그려진 다음 인쇄 창을 연다.
    const timer = setTimeout(() => {
      if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
    }, 300);
    return () => clearTimeout(timer);
  }, [qr]);

  async function copy(value: string, what: string) {
    const ok = await copyToClipboard(value);
    setNotice(ok ? `${what} 복사했어요. 알림장이나 단체 대화방에 붙여 넣어 주세요.` : `${what} 복사하지 못했어요. 미리보기 글을 길게 눌러 직접 복사해 주세요.`);
  }

  async function printQr() {
    if (!link) return;
    if (qr) {
      if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
      return;
    }
    const dataUrl = await QRCode.toDataURL(link, { width: 480, margin: 1 }).catch(() => null);
    if (!dataUrl) {
      setNotice('QR을 만들지 못했어요. 링크 복사를 써 주세요.');
      return;
    }
    setQr(dataUrl);
  }

  async function share() {
    if (!text || !link) return;
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (nav && typeof nav.share === 'function') {
      try {
        await nav.share({ title: `${classGroup.name} 반 초대`, text });
        return;
      } catch (failure) {
        // 공유 창을 닫은 것(AbortError)은 실패가 아니다.
        if (failure instanceof Error && failure.name === 'AbortError') return;
      }
    }
    await copy(text, '공유 창을 열 수 없어 안내문을');
  }

  return (
    <ClassLinkStage
      title="보호자님께 안내를 보내 주세요"
      subtitle="반 코드와 안내문을 알림장이나 단체 대화방에 그대로 붙여 넣으면 돼요."
      onBack={onBack}
      maxWidth={1440}
      footer={<ClassLinkButton label="반 관리로 가기 →" onPress={onDone} />}
    >
      <ClassLinkCard style={[styles.split, compact ? styles.splitCompact : styles.splitWide]}>
        <View style={[styles.preview, !compact && styles.previewWide]}>
          <Text style={[styles.previewCaption, !compact && styles.previewCaptionWide]}>안내문 미리보기</Text>
          <Text style={[styles.previewText, !compact && styles.previewTextWide]} selectable>
            {text ?? '지난 반이라 보호자를 새로 들일 수 없어요.'}
          </Text>
        </View>
        <View style={[styles.methods, compact && styles.methodsCompact]}>
          <Text accessibilityRole="header" style={[styles.methodsTitle, !compact && styles.methodsTitleWide]}>
            보내는 방법
          </Text>
          <ClassLinkButton label="안내문 전체 복사" onPress={() => text && void copy(text, '안내문을')} disabled={!text} />
          <ClassLinkButton label="링크만 복사" variant="secondary" onPress={() => link && void copy(link, '링크를')} disabled={!link} />
          <ClassLinkButton label="QR 안내장 인쇄" variant="secondary" onPress={() => void printQr()} disabled={!link} />
          <ClassLinkButton label="카카오톡으로 공유" variant="secondary" onPress={() => void share()} disabled={!text} />
          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.notice}>
              {notice}
            </Text>
          ) : null}
          <View style={[styles.hint, !compact && styles.hintWide]}>
            <Text style={[styles.hintStrong, !compact && styles.hintStrongWide]}>링크로 들어오면 반 코드가 자동으로 입력돼요.</Text>
            <Text style={[styles.hintText, !compact && styles.hintTextWide]}>반 코드는 반 관리 화면에서 언제든 다시 볼 수 있어요.</Text>
          </View>
        </View>
      </ClassLinkCard>
      {qr && code ? (
        <View style={styles.qrSheet} accessible accessibilityLabel={`${classGroup.name} 반 초대 QR 안내장`}>
          <Text style={styles.qrTitle}>{`${classGroup.name} 보호자님, QR을 찍어 우리 반에 들어와 주세요`}</Text>
          <Image source={{ uri: qr }} style={styles.qrImage} accessibilityIgnoresInvertColors />
          <Text style={styles.qrCode}>{`반 코드 ${code}`}</Text>
        </View>
      ) : null}
    </ClassLinkStage>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'stretch', gap: space[32] },
  splitCompact: { flexDirection: 'column' },
  preview: {
    flex: 1.4,
    minWidth: 0,
    minHeight: 360,
    padding: space[24],
    gap: space[16],
    borderRadius: radius[24],
    borderWidth: borderWidth[1],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.secondary,
  },
  previewCaption: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  previewText: { ...textStyles.desktop.bodyLarge, fontWeight: '400', lineHeight: 30, color: L.text.primary },
  methods: { flex: 1, minWidth: 0, gap: space[16] },
  methodsCompact: { flex: 0 },
  methodsTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  notice: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  hint: { padding: space[20], gap: space[4], borderRadius: radius[16], backgroundColor: L.bg.brandSubtle },
  hintStrong: { ...textStyles.desktop.bodySmall, fontWeight: '600', color: L.text.interactive.selected },
  hintText: { ...textStyles.desktop.bodySmall, color: L.text.tertiary },
  qrSheet: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: space[16],
    padding: space[32],
    borderRadius: radius[24],
    backgroundColor: L.bg.primary,
  },
  qrTitle: { ...textStyles.desktop.heading4, fontWeight: '700', color: L.text.primary, textAlign: 'center' },
  qrImage: { width: 240, height: 240 },
  qrCode: { ...textStyles.desktop.heading3, color: L.text.interactive.selected },
  // 넓은 화면(시안 CLS-04): 미리보기 768 폭, 오른쪽 보내는 방법, 간격 48.
  splitWide: { gap: space[48] },
  previewWide: { flex: 0, width: 768, padding: space[32], borderRadius: radius[32], borderColor: W.neutral200, backgroundColor: W.neutral50 },
  previewCaptionWide: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: W.neutral700 },
  previewTextWide: { fontSize: 20, lineHeight: 30, color: W.neutral900 },
  methodsTitleWide: { fontSize: 24, lineHeight: 34, color: W.neutral900 },
  hintWide: { paddingHorizontal: space[24], paddingVertical: space[20], borderRadius: radius[32], backgroundColor: W.purple50 },
  hintStrongWide: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: W.purple600 },
  hintTextWide: { fontSize: 17, lineHeight: 26, color: W.neutral700 },
});
