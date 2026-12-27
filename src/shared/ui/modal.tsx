import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { ActionButton } from './action-button';
import { modalBackdropStyle, modalSurfaceStyle } from './modal-appearance';
import { EASE_IN_SINE, EASE_OUT_SINE, usePresenceAnimation } from './motion';
import { storybookTheme } from './theme';
import { borderWidth, radius, semanticColors, space } from './tokens';

const L = semanticColors.light;

type ModalAction = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

type ModalProps = {
  visible: boolean;
  eyebrow?: string;
  title?: string;
  children?: ReactNode;
  /** 오른쪽/기본 액션. Solid 2.0 팝업 규칙상 긍정 액션. */
  positiveAction?: ModalAction;
  /** 부정/취소 액션. */
  negativeAction?: ModalAction;
  /** 팝업을 닫거나 단계를 전환하는 등, 버튼이 아닌 텍스트 링크 액션. */
  linkAction?: { label: string; onPress: () => void };
  accessibilityLabel: string;
  /**
   * 긴 폼(새 수업 만들기 등)용 - 카드 높이를 화면 안으로 제한하고 본문만 스크롤해, 버튼은 늘 카드 아래에
   * 보이게 한다. 끄면(기본) 예전처럼 카드 전체가 스크림 안에서 스크롤된다.
   */
  pinActions?: boolean;
  /** pinActions일 때 버튼 바로 위에 붙는 요약(예: "매주 목요일 15:00 · 12회"). */
  actionsNote?: ReactNode;
  /**
   * 'form': 여러 단계로 나뉜 긴 설문용 - 넓게(640) 하고 높이를 화면에 맞춰 고정해 단계가 바뀌어도 카드 크기가 그대로다.
   * pinActions와 같이 쓴다.
   * 'dialog': 웹 작은 창 시안(마이페이지 12-27) - 폭 624, 둥글기 40, 안쪽 여백 36/32/32, 제목 26.
   * 버튼을 한 줄에 나란히 두려면 positive/negativeAction 대신 children에 직접 넣는다.
   */
  size?: 'default' | 'form' | 'dialog';
  /** pinActions일 때 기본 버튼 대신 넣는 하단 줄(예: 이전·다음을 한 줄로). */
  footer?: ReactNode;
  /** 바뀌면 본문 스크롤을 맨 위로 - 여러 단계 폼에서 다음 단계가 앞 단계 스크롤 위치에서 열리지 않게. */
  bodyKey?: string | number;
};

/**
 * Solid 2.0의 팝업 규칙을 따른다: Container > Title(optional) > Contents > Button(최대 2개).
 * 배경(scrim)에는 onPress를 아예 달지 않아 "딤 영역을 탭해도 닫히지 않는다"를 구조적으로
 * 보장한다 - 닫으려면 버튼이나 linkAction을 명시적으로 눌러야 한다.
 *
 * 카드는 usePresenceAnimation으로 페이드+스케일 인/아웃되지만, 딤 배경 자체는 Solid 2.0
 * 스펙대로("Dimmed 처리에 transition을 적용하지 않음") mount와 함께 즉시 나타나고 사라진다 -
 * 애니메이션은 카드에만 건다.
 */
export function Modal({
  visible,
  eyebrow,
  title,
  children,
  positiveAction,
  negativeAction,
  linkAction,
  accessibilityLabel,
  pinActions = false,
  actionsNote,
  size = 'default',
  footer,
  bodyKey,
}: ModalProps) {
  const { mounted, entered, durationMs } = usePresenceAnimation(visible);
  const { height: windowHeight } = useWindowDimensions();
  const cardRef = useRef<View>(null);
  const previouslyFocused = useRef<Element | null>(null);

  // 키보드/스크린리더 사용자가 열림과 동시에 카드 안으로 들어오고, 닫히면 원래 있던
  // 요소(트리거 버튼 등)로 돌아가게 한다 - RNW View는 tabIndex를 그대로 DOM에 통과시킨다.
  useEffect(() => {
    if (!visible || !mounted) return;
    previouslyFocused.current = typeof document !== 'undefined' ? document.activeElement : null;
    const node = cardRef.current as unknown as HTMLElement | null;
    node?.focus?.();
    return () => {
      const previous = previouslyFocused.current as HTMLElement | null;
      previous?.focus?.();
    };
  }, [visible, mounted]);

  // Tab 키가 스크림을 뚫고 뒤쪽 요소로 새어나가지 않도록 포커스를 카드 안에서 순환시킨다 -
  // createPortal이 body에 붙이므로 DOM 순서상 카드 뒤 형제 요소들이 여전히 tab 대상이 되기
  // 때문. 스크림 tap 차단과 같은 이유("모달 밖 요소는 조작 불가")를 키보드에도 적용.
  // Escape는 처리하지 않는다 - Solid 2.0 스펙이 "닫으려면 버튼/linkAction을 명시적으로 눌러야
  // 한다"로 스크림 tap도 무시하는 것과 같은 결. 닫기가 필요한 모달은 linkAction/negativeAction으로
  // 명시적 버튼을 두고, 사용자가 Tab으로 그 버튼에 포커스한 뒤 Space/Enter로 닫는다.
  useEffect(() => {
    if (!visible || typeof document === 'undefined') return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Tab') return;
      const cardNode = cardRef.current as unknown as HTMLElement | null;
      if (!cardNode) return;
      const focusables = cardNode.querySelectorAll<HTMLElement>(
        'a[href], button, textarea, input, select, [tabindex]:not([tabindex="-1"])',
      );
      const list = Array.from(focusables).filter((element) =>
        element.tabIndex >= 0 && !element.matches(':disabled, [aria-disabled="true"]') &&
        element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden',
      );
      if (list.length === 0) {
        event.preventDefault();
        cardNode.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const insideCard = active ? cardNode.contains(active) : false;
      if (event.shiftKey) {
        if (!insideCard || active === cardNode || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (!insideCard || active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  if (!mounted) return null;

  const actions = <ModalActions positiveAction={positiveAction} negativeAction={negativeAction} linkAction={linkAction} />;

  const scrim = (
    <View
      // position:'fixed'로 조상 높이와 무관하게 항상 뷰포트 전체를 덮는다.
      // RN의 position 타입엔 'fixed'가 없어 이 한 스타일만 any로 둔다.
      style={[styles.scrim, { position: 'fixed' } as any]}
      accessibilityViewIsModal
      accessibilityRole="none"
      {...({ role: 'dialog', 'aria-modal': true } as any)}
      accessibilityLabel={accessibilityLabel}
    >
      {
        // 짧은 콘텐츠는 중앙 정렬하고, 뷰포트보다 긴 카드(예: LaunchNotificationGate 폼)는
        // 스크롤해서 끝까지 닿을 수 있게 ScrollView로 감싼다.
      }
      <ScrollView
        style={styles.scrimScroll}
        contentContainerStyle={styles.scrimScrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View
          ref={cardRef}
          // 카드 자체를 포커스 대상으로 만들어 모달이 열리자마자 키보드 포커스가 스크림 뒤
          // 콘텐츠가 아니라 카드 안으로 들어오게 한다 (tabIndex는 RNW가 DOM에 그대로 전달한다).
          {...({ tabIndex: -1 } as any)}
          // react-native-web은 transitionProperty 등 웹 전용 CSS 확장을 style로 그대로
          // 통과시켜 주지만, RN의 ViewStyle 타입에는 없어서 이 스타일 객체만 any로 둔다.
          style={[
            styles.card,
            // 스크림 여백(위아래 20씩)을 뺀 화면 높이까지만 - 넘치는 본문은 pinnedBody 안에서 스크롤한다.
            pinActions && { maxHeight: windowHeight - 40 },
            size === 'form' && [styles.formCard, { height: Math.min(FORM_CARD_MAX_HEIGHT, windowHeight - 40) }],
            size === 'dialog' && styles.dialogCard,
            {
              opacity: entered ? 1 : 0,
              transform: [{ scale: entered ? 1 : 0.96 }],
              transitionProperty: 'opacity, transform',
              transitionDuration: `${durationMs}ms`,
              transitionTimingFunction: entered ? EASE_OUT_SINE : EASE_IN_SINE,
              outlineStyle: 'none',
            } as any,
          ]}
        >
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          {title ? <Text style={[styles.title, size === 'dialog' && styles.dialogTitle]} accessibilityRole="header">{title}</Text> : null}
          {pinActions ? (
            <ScrollView
              key={bodyKey}
              style={[styles.pinnedBody, size === 'form' && styles.formBody]}
              contentContainerStyle={styles.pinnedBodyContent}
            >
              {children}
            </ScrollView>
          ) : children}
          {pinActions ? (
            <View style={styles.pinnedActions}>
              {actionsNote}
              {footer ?? actions}
            </View>
          ) : actions}
        </View>
      </ScrollView>
    </View>
  );

  // react-native-web의 View는 기본으로 position:'relative' + zIndex:0이라 View 하나하나가
  // 독립된 stacking context다. 트리 안에 두면 scrim의 zIndex는 부모 안에서만 의미가 있어,
  // DOM 순서상 뒤에 오는 형제 섹션이 스크림을 덮는다 - 그래서 document.body에 포탈로 올린다
  // (React context는 포탈을 통과해도 유지된다).
  if (typeof document === 'undefined') return scrim;
  return createPortal(scrim, document.body);
}

function ModalActions({
  positiveAction,
  negativeAction,
  linkAction,
}: Pick<ModalProps, 'positiveAction' | 'negativeAction' | 'linkAction'>) {
  return (
    <>
      {positiveAction ? (
        <ActionButton
          variant="primary"
          label={positiveAction.label}
          onPress={positiveAction.onPress}
          disabled={positiveAction.disabled}
          loading={positiveAction.loading}
        />
      ) : null}
      {negativeAction ? (
        <ActionButton
          variant="secondaryFull"
          label={negativeAction.label}
          onPress={negativeAction.onPress}
          disabled={negativeAction.disabled}
          loading={negativeAction.loading}
        />
      ) : null}
      {linkAction ? (
        <Pressable
          style={styles.linkButton}
          onPress={linkAction.onPress}
          accessibilityRole="button"
          accessibilityLabel={linkAction.label}
        >
          <Text style={styles.linkButtonText}>{linkAction.label}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

// size='form' 카드 높이 상한 - 노트북 화면에서 한 단계(문항 3~5개)가 스크롤 없이 들어가는 높이.
const FORM_CARD_MAX_HEIGHT = 720;

/** Modal 안에서 본문 문단에 쓰는 표준 텍스트 스타일 - one-story 모달 3개가 공유하던 값. */
export function ModalBody({ children }: { children: ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

const styles = StyleSheet.create({
  formCard: { maxWidth: 640 },
  dialogCard: { maxWidth: 624, borderRadius: 40, paddingTop: 36, paddingBottom: 32, paddingHorizontal: 32, gap: 24 },
  dialogTitle: { fontSize: 26, lineHeight: 34, letterSpacing: 0 },
  // 높이가 고정된 카드에서 본문이 남는 높이를 채워 하단 줄이 늘 카드 바닥에 붙게.
  formBody: { flexGrow: 1 },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: storybookTheme.zIndex.overlay,
    ...modalBackdropStyle,
  },
  scrimScroll: {
    flex: 1,
  },
  scrimScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    ...modalSurfaceStyle,
    padding: space[24],
    gap: space[12],
  },
  eyebrow: {
    alignSelf: 'center',
    color: L.text.interactive.selected,
    backgroundColor: L.bg.brandSubtle,
    borderRadius: radius.rounded,
    paddingHorizontal: space[12],
    paddingVertical: 6,
    fontSize: storybookTheme.type.xxs,
    fontWeight: storybookTheme.type.weight.bold,
  },
  title: {
    color: L.text.primary,
    fontSize: storybookTheme.type.xl,
    lineHeight: storybookTheme.type.xl * storybookTheme.lineHeight.tight,
    letterSpacing: storybookTheme.type.xl * storybookTheme.tracking.heading,
    fontWeight: storybookTheme.type.weight.bold,
    textAlign: 'center',
  },
  pinnedBody: { flexGrow: 0, flexShrink: 1 },
  pinnedBodyContent: { paddingBottom: space[4] },
  pinnedActions: {
    gap: space[12],
    paddingTop: space[12],
    borderTopWidth: borderWidth[1],
    borderTopColor: L.border.secondary,
  },
  linkButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkButtonText: {
    color: L.text.link,
    fontSize: storybookTheme.type.xs,
    fontWeight: storybookTheme.type.weight.bold,
    textDecorationLine: 'underline',
  },
  body: {
    color: L.text.secondary,
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * storybookTheme.lineHeight.normal,
    textAlign: 'center',
  },
});
