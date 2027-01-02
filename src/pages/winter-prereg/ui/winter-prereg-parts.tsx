import { createContext, useContext, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { webColors as C } from '@/shared/ui';
import { WINTER_ORDER_CLOSES_AT, WINTER_ORDER_OPENS_AT, formatWinterDay, winterDaysLeft } from '@/entities/winter-order';

import { ct, webOnly } from './camp/camp-kit';
import { WINTER_PRICES } from './winter-prices';
import { WinterButton, WinterLink, tx, useWinterSize } from './winter-kit';

/**
 * 사전 신청 폼과 신청 완료 화면 조각(피그마 5번 묶음 PRE-01B 3175:9514, PRE-03 3141:17593, card/오픈 안내 3579:12463).
 * 데스크톱(lg)은 1232 폭에 왼쪽 764, 오른쪽 444 두 칸이다. 좁은 화면(sm)은 한 줄로 쌓고 글자를 줄인다.
 * 시안 글꼴은 앱 글꼴과 같은 NanumSquareRound라 굵기를 그대로 쓴다.
 */

export type PassKey = 'BASIC' | 'PREMIUM';

/**
 * 판매 기간(여는 시각, 닫는 시각). 페이지가 서버 quote 값으로 채우고, 못 읽었으면 기본값(1/4 00:00 ~ 1/12 00:00 KST)이다.
 * 폼 함수의 props를 늘리지 않으려고 문맥으로 내려 준다.
 */
export type WinterWindowValue = { opensAt: string; closesAt: string; open: boolean };
const WinterWindowContext = createContext<WinterWindowValue>({ opensAt: WINTER_ORDER_OPENS_AT, closesAt: WINTER_ORDER_CLOSES_AT, open: false });
export const WinterWindow = WinterWindowContext.Provider;
export function useWinterWindow(): WinterWindowValue {
  return useContext(WinterWindowContext);
}

const INK = C.neutral900;
/** 시안 app-icon/red. 사전 신청 할인 금액과 입금 기한 안내 글자. */
const RED = '#f2475c';

function useLg(): boolean {
  return useWinterSize() === 'lg';
}

/** 데스크톱 글자와 좁은 화면 글자. */
function f(lg: boolean, big: [number, number, '400' | '700' | '800'], small: [number, number, '400' | '700' | '800']): TextStyle {
  const [size, line, weight] = lg ? big : small;
  return ct(size, line, weight);
}

/** 화면 머리말. 제목 옆에 상태 칩(접수 완료, 구매 가능)을 붙인다. */
export function PreregHead({ title, sub, chip }: { title: string; sub?: string; chip?: string }) {
  const lg = useLg();
  return (
    <View style={styles.head}>
      <View style={styles.headRow}>
        <Text accessibilityRole="header" aria-level={1} style={[f(lg, [44, 56, '700'], [26, 36, '700']), styles.ink]}>
          {title}
        </Text>
        {chip ? <PreregChip label={chip} /> : null}
      </View>
      {sub ? <Text style={[f(lg, [20, 30, '400'], [15, 23, '400']), styles.body]}>{sub}</Text> : null}
    </View>
  );
}

/** 초록 상태 칩(시안 WEB/칩 초록 작게: 높이 28, 좌우 14, 14 Bold Green 600). 놓인 줄 가운데에 선다. */
export function PreregChip({ label }: { label: string }) {
  return (
    <View style={styles.chip}>
      <Text style={[ct(14, 20, '700'), styles.chipText]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** 돌아가기 링크(시안 "링크 · 돌아가기"). 22 화살표 그림과 20 Bold 보라 글자, 아래 24 띄움. */
export function PreregBack({ label, onPress }: { label: string; onPress: () => void }) {
  const lg = useLg();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.back, lg && styles.backLg, pressed && styles.pressed]}>
      <Image source={{ uri: '/winter/prereg/back-arrow.svg' }} style={lg ? styles.backIcon : styles.backIconSm} accessibilityElementsHidden importantForAccessibility="no" />
      <Text style={[f(lg, [20, 30, '700'], [15, 23, '700']), styles.brand]}>{label}</Text>
    </Pressable>
  );
}

/** 카드 안 글자 링크(시안 "링크 · 이메일 주소 바꾸기"). 17 Bold 보라. */
export function PreregTextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const lg = useLg();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}>
      <Text style={[f(lg, [17, 26, '700'], [14, 21, '700']), styles.brand]}>{label}</Text>
    </Pressable>
  );
}

/**
 * 입력칸 옆 버튼(시안 WEB/버튼 중간 56). primary는 보라 채움("인증하기"), secondary는 흰 바탕에 보라 200 테두리 2("인증번호 받기").
 */
export function PreregFieldButton({
  label,
  onPress,
  variant,
  disabled = false,
  loading = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant: 'primary' | 'secondary';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
}) {
  const lg = useLg();
  const off = disabled || loading;
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={off}
      disabled={off}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.fieldButton,
        !lg && styles.fieldButtonSm,
        primary ? styles.fieldButtonPrimary : styles.fieldButtonSecondary,
        disabled && styles.fieldButtonOff,
        (pressed || hovered) && !off && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? C.white : C.purple600} />
      ) : (
        <Text style={[f(lg, [17, 26, '700'], [14, 21, '700']), primary ? styles.onBrand : styles.brand]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** 두 칸. 왼쪽이 넓고 오른쪽이 요약이다. 좁은 화면은 위아래로 쌓는다. */
export function TwoColumns({ left, right, narrowRight = false }: { left: ReactNode; right: ReactNode; narrowRight?: boolean }) {
  const lg = useLg();
  return (
    <View style={[styles.columns, !lg && styles.columnsSm]}>
      <View style={[styles.left, lg && (narrowRight ? styles.leftDone : styles.leftForm)]}>{left}</View>
      <View style={[styles.right, lg && (narrowRight ? styles.rightDone : styles.rightForm)]}>{right}</View>
    </View>
  );
}

/** 흰 카드(테두리 Neutral 300, 반지름 32). 제목 26 ExtraBold와 설명 17. */
export function PanelCard({
  title,
  sub,
  aside,
  children,
  pad = 'form',
  style,
}: {
  title: string;
  sub?: string;
  /** 제목 줄 오른쪽(입금 안내의 "입금 확인 전" 칩 등). */
  aside?: ReactNode;
  children?: ReactNode;
  /** form: 왼쪽 폼 카드(좌우 40, 위아래 32). summary: 오른쪽 요약 카드(사방 36). record: 완료 화면 신청 내역(좌우 40, 위아래 36). */
  pad?: 'form' | 'summary' | 'record';
  style?: StyleProp<ViewStyle>;
}) {
  const lg = useLg();
  return (
    <View style={[styles.panel, lg && pad === 'summary' && styles.panelSummary, lg && pad === 'record' && styles.panelRecord, !lg && styles.panelSm, style]}>
      <View style={styles.gap6}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" aria-level={2} style={[f(lg, [26, 36, '800'], [19, 28, '800']), styles.ink, styles.titleText]}>
            {title}
          </Text>
          {aside}
        </View>
        {sub ? <Text style={[f(lg, [17, 26, '400'], [14, 21, '400']), styles.body]}>{sub}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/**
 * 이용권 두 장(PRE-01B "희망 이용권"). 고른 카드는 보라 테두리 3과 보라 칩, 다른 카드는 회색 바탕에 흰 칩이다.
 * 아무것도 안 골랐으면(PRE-01·02) 두 장 모두 흰 바탕에 연보라 칩이다.
 */
export function PassPicker({ value, onChange }: { value: PassKey | null; onChange: (next: PassKey) => void }) {
  const lg = useLg();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="희망 이용권" style={[styles.passRow, !lg && styles.passRowSm]}>
      {(['BASIC', 'PREMIUM'] as const).map((key) => {
        const item = WINTER_PRICES[key];
        const on = value === key;
        const idle = value === null;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={`${item.name} ${item.prereg}, 정가 ${item.regular}`}
            onPress={() => onChange(key)}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.pass, on ? styles.passOn : idle ? styles.passIdle : styles.passOff, hovered && !on && styles.passHover]}
          >
            <View style={styles.passTop}>
              <View style={styles.passName}>
                <Text style={[f(lg, [20, 30, '700'], [16, 24, '700']), styles.ink]}>{item.name}</Text>
                <View style={[styles.passChip, on ? styles.passChipOn : idle ? styles.passChipIdle : styles.passChipOff]}>
                  <Text style={[ct(14, 20, '700'), on ? styles.white : idle ? styles.brand : styles.body]}>{item.discount}</Text>
                </View>
              </View>
              <View style={[styles.radio, on ? styles.radioOn : styles.radioOff]} />
            </View>
            <View style={styles.passPrice}>
              <Text style={[f(lg, [26, 36, '800'], [20, 28, '800']), on ? styles.brand : styles.ink]}>{item.prereg}</Text>
              <Text style={[f(lg, [17, 26, '400'], [14, 21, '400']), styles.strike]}>{item.regular}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 약관 동의 한 줄. 체크박스 36(반지름 8), [필수]는 보라, [선택]은 회색 글자. */
export function ConsentCheck({
  checked,
  onChange,
  tag,
  label,
  trailing,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  tag: '[필수]' | '[선택]';
  label: string;
  trailing?: ReactNode;
}) {
  const lg = useLg();
  const text = f(lg, [17, 26, '700'], [14, 21, '700']);
  return (
    <View style={styles.checkRow}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`${tag} ${label}`} aria-checked={checked} onPress={() => onChange(!checked)} style={styles.checkPress}>
        <View style={[styles.checkBox, !lg && styles.checkBoxSm, checked ? styles.checkOn : styles.checkOff]}>
          {checked ? <Text style={[ct(lg ? 18 : 15, lg ? 20 : 17, '800'), styles.white]}>✓</Text> : null}
        </View>
        <Text style={[text, styles.checkLabel]}>
          <Text style={tag === '[필수]' ? styles.brand : styles.muted500}>{tag}</Text>
          <Text style={styles.ink}>{` ${label}`}</Text>
        </Text>
      </Pressable>
      {trailing ? <View style={styles.checkTrailing}>{trailing}</View> : null}
    </View>
  );
}

/** 이름-값 한 줄. 이름은 Neutral 600 Regular, 값은 Bold. pink는 할인 금액(시안 app-icon/red). 정가 줄(strike)도 Bold다. */
export function InfoRow({ label, value, tone = 'ink', strong = false }: { label: string; value: string; tone?: 'ink' | 'brand' | 'pink' | 'strike'; strong?: boolean }) {
  const lg = useLg();
  const text = f(lg, [20, 30, '400'], [15, 23, '400']);
  const valueText = f(lg, [20, 30, '700'], [15, 23, '700']);
  const toneStyle = { ink: styles.ink, brand: styles.brand, pink: styles.red, strike: styles.strikeValue }[tone];
  return (
    <View style={styles.row}>
      <Text style={[strong ? valueText : text, strong ? styles.ink : styles.muted, styles.rowLabel]}>{label}</Text>
      <Text style={[valueText, toneStyle, styles.rowValue]}>{value}</Text>
    </View>
  );
}

/** 구분선 아래 큰 금액 줄(사전 신청 비용 0원, 할인가 19,900원). */
export function TotalRow({ label, value }: { label: string; value: string }) {
  const lg = useLg();
  return (
    <View style={styles.row}>
      <Text style={[f(lg, [20, 30, '700'], [15, 23, '700']), styles.ink]}>{label}</Text>
      <Text style={[f(lg, [32, 42, '800'], [24, 32, '800']), styles.brand]}>{value}</Text>
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

/** 카드 아래 큰 보라 버튼(64). 못 누를 때는 시안 비활성 모양(Neutral 50 바탕, Neutral 200 테두리, 20 Bold Neutral 500 글자)이다. */
export function PanelButton({ label, onPress, disabled = false, loading = false }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean }) {
  const lg = useLg();
  const text = disabled ? f(lg, [20, 30, '700'], [16, 24, '700']) : f(lg, [22, 32, '700'], [17, 26, '700']);
  return (
    <WinterButton
      label={label}
      height={lg ? 64 : 54}
      text={text}
      onPress={onPress}
      disabled={disabled}
      loading={loading}
      tint={disabled ? C.neutral500 : undefined}
      style={disabled ? styles.buttonOff : undefined}
    />
  );
}

/** 버튼 아래 회색 안내 한 줄(가운데). */
export function PanelHint({ children }: { children: string }) {
  const lg = useLg();
  return <Text style={[f(lg, [17, 26, '400'], [14, 21, '400']), styles.body, styles.center]}>{children}</Text>;
}

/**
 * 사전 신청 폼 오른쪽 "신청 내용"(PRE-01B). 이용권을 고르면 희망 이용권과 구매할 때 할인가 줄이 붙는다.
 * 할인 구매 기간은 판매 시각(WinterWindow)에서 만든다.
 */
export function ApplySummary({
  product,
  hint,
  disabled,
  loading,
  onSubmit,
}: {
  product: PassKey | null;
  hint: string;
  disabled: boolean;
  loading: boolean;
  onSubmit: () => void;
}) {
  const { opensAt, closesAt } = useWinterWindow();
  const open = formatWinterDay(opensAt);
  const close = formatWinterDay(closesAt, 'close');
  const sameMonth = open.split(' ')[0] === close.split(' ')[0];
  const period = open && close ? `${open} – ${sameMonth ? close.split(' ')[1] : close}` : '';
  return (
    <PanelCard title="신청 내용" pad="summary">
      <InfoRow label="프로그램" value="그림책 모험대 1기" />
      <InfoRow label="이용 대상" value="4~9세" />
      <InfoRow label="구성" value="그림책 4편" />
      {period ? <InfoRow label="할인 구매 기간" value={period} /> : null}
      {product ? (
        <>
          <InfoRow label="희망 이용권" value={WINTER_PRICES[product].name} />
          <InfoRow label="구매할 때 할인가" value={WINTER_PRICES[product].prereg} tone="brand" />
        </>
      ) : null}
      <Divider />
      <TotalRow label="사전 신청 비용" value="0원" />
      <PanelButton label="사전 신청 완료하기" onPress={onSubmit} disabled={disabled} loading={loading} />
      <PanelHint>{hint}</PanelHint>
    </PanelCard>
  );
}

/**
 * 오픈 안내 띠(card/오픈 안내 3579:12463). 왼쪽 달력 칸은 여는 날에서 만든다.
 * 열리기 전은 "오픈까지 D-N", 열린 뒤는 "구매 마감 D-N"이다. 날짜는 WinterWindow(서버 quote 또는 기본값)에서 읽는다.
 */
export function OpenNotice({ title, sub }: { title: string; sub?: string }) {
  const lg = useLg();
  const { opensAt, closesAt, open } = useWinterWindow();
  const day = formatWinterDay(opensAt);
  const [month, date] = day ? day.split(' ') : ['', ''];
  const left = winterDaysLeft(open ? closesAt : opensAt, open ? 'close' : 'open');
  const pill = left === null ? null : `${open ? '구매 마감' : '오픈까지'} D-${left}`;
  return (
    <View style={[styles.notice, !lg && styles.noticeSm]}>
      {day ? (
        <View style={[styles.calendar, !lg && styles.calendarSm]} accessibilityLabel={`${day}`}>
          <View style={[styles.calendarHead, !lg && styles.calendarHeadSm]}>
            <Text style={[f(lg, [20, 28, '800'], [14, 20, '800']), styles.ink]}>{month}</Text>
          </View>
          <View style={styles.calendarBody}>
            <Text style={[f(lg, [60, 66, '800'], [34, 40, '800']), styles.purple700]}>{date.replace('일', '')}</Text>
          </View>
        </View>
      ) : null}
      <View style={styles.noticeCopy}>
        <Text style={[f(lg, [20, 30, '700'], [14, 21, '700']), styles.lavender]}>겨울방학 그림책 모험대 1기</Text>
        <Text style={[f(lg, [36, 46, '800'], [21, 29, '800']), styles.white]}>{title}</Text>
        {sub ? <Text style={[f(lg, [20, 30, '400'], [14, 21, '400']), styles.white]}>{sub}</Text> : null}
      </View>
      {pill ? (
        <View style={[styles.dday, !lg && styles.ddaySm]}>
          <Text style={[f(lg, [26, 36, '800'], [17, 24, '800']), styles.ink]}>{pill}</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * 하늘색 안내 상자(접수 확인 메일, 아직 결제 전).
 * strong은 사전 신청 완료 화면 시안 모양(Skyblue 100 바탕, Skyblue 400 테두리, 반지름 16)이다. 구매 카드는 예전 모양 그대로 쓴다.
 */
export function SkyBox({ head, body, strong = false }: { head: string; body: string; strong?: boolean }) {
  const lg = useLg();
  return (
    <View style={[styles.sky, strong && styles.skyStrong, !lg && styles.skySm]}>
      <Text style={[f(lg, [20, 30, '700'], [15, 23, '700']), styles.ink]}>{head}</Text>
      <Text style={[f(lg, [17, 26, '400'], [14, 21, '400']), styles.body]}>{body}</Text>
    </View>
  );
}

/**
 * 신청 완료 화면 오른쪽 "구매할 때 금액"(PRE-03). 고른 이용권의 정가, 사전 신청 할인, 할인가를 보인다.
 * 상품을 고르지 않은 예전 신청은 기본형으로 보인다.
 */
export function DonePriceCard({ product, button, links }: { product: PassKey; button: { label: string; onPress: () => void }; links?: ReactNode }) {
  const lg = useLg();
  const { closesAt } = useWinterWindow();
  const item = WINTER_PRICES[product];
  const close = formatWinterDay(closesAt, 'close');
  return (
    <View style={styles.gap16}>
      <PanelCard title="구매할 때 금액" pad="summary">
        <InfoRow label={item.name} value={item.regular} tone="strike" />
        <InfoRow label="사전 신청 할인" value={`-${item.off}`} tone="pink" />
        <Divider />
        <TotalRow label="할인가" value={item.prereg} />
        {close ? (
          <View style={styles.pinkBox}>
            <Text style={[f(lg, [17, 26, '700'], [14, 21, '700']), styles.red, styles.center]}>{`${close} 23:59까지 구매하면 이 가격이에요\n구매한 때부터 24시간 안에 입금해 주세요`}</Text>
          </View>
        ) : null}
        <PanelButton label={button.label} onPress={button.onPress} />
      </PanelCard>
      {links ? <View style={styles.links}>{links}</View> : null}
    </View>
  );
}

/** 완료 화면 아래 작은 글자 링크(사전 신청 취소, 안내 메일 설정). strong은 시안 PRE-03 "글자 중간" 버튼(17 Bold)이다. */
export function DoneLink({ label, onPress, tone = 'muted', strong = false }: { label: string; onPress: () => void; tone?: 'brand' | 'muted'; strong?: boolean }) {
  const lg = useLg();
  const text = strong ? f(lg, [17, 26, '700'], [14, 21, '700']) : lg ? tx(17, 26, '500') : tx(14, 21, '500');
  return <WinterLink label={label} tone={tone} onPress={onPress} text={text} />;
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titleText: { flexShrink: 1 },
  ink: { color: INK },
  body: { color: C.neutral700 },
  muted: { color: C.neutral600 },
  muted500: { color: C.neutral500 },
  brand: { color: C.purple600 },
  white: { color: C.white },
  lavender: { color: '#eae2fa' },
  purple700: { color: '#512fa8' },
  center: { textAlign: 'center' },
  strike: { color: C.neutral500, textDecorationLine: 'line-through' },
  strikeValue: { color: C.neutral500, textDecorationLine: 'line-through' },
  gap6: { gap: 6 },
  gap16: { gap: 16 },
  head: { gap: 8 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  columnsSm: { flexDirection: 'column', alignItems: 'stretch', gap: 16 },
  left: { gap: 24, minWidth: 0 },
  right: { minWidth: 0 },
  leftForm: { flex: 764, gap: 24 },
  rightForm: { flex: 444 },
  // 완료 화면도 폼과 같은 764, 444다(시안 PRE-03B 3175:9828).
  leftDone: { flex: 764, gap: 24 },
  rightDone: { flex: 444 },
  panel: { gap: 20, paddingHorizontal: 40, paddingVertical: 32, borderRadius: 32, borderWidth: 1, borderColor: C.neutral300, backgroundColor: C.white },
  panelSummary: { paddingHorizontal: 36, paddingVertical: 36 },
  panelRecord: { paddingVertical: 36 },
  panelSm: { gap: 14, paddingHorizontal: 20, paddingVertical: 22, borderRadius: 24 },
  passRow: { flexDirection: 'row', gap: 16 },
  passRowSm: { flexDirection: 'column', gap: 10 },
  pass: { flex: 1, minWidth: 0, gap: 8, paddingHorizontal: 24, paddingVertical: 20, borderRadius: 24 },
  passOn: { borderWidth: 3, borderColor: C.purple500, backgroundColor: C.white, paddingHorizontal: 22, paddingVertical: 18 },
  passOff: { borderWidth: 1, borderColor: '#e0dee5', backgroundColor: '#f1f1f3' },
  passIdle: { borderWidth: 1, borderColor: '#e0dee5', backgroundColor: C.white },
  passHover: { borderColor: C.purple300 },
  passTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  passName: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, flexWrap: 'wrap' },
  passChip: { height: 28, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999 },
  passChipOn: { backgroundColor: C.purple500 },
  passChipOff: { backgroundColor: C.white },
  passChipIdle: { backgroundColor: C.purple50 },
  radio: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.white },
  radioOn: { borderWidth: 9, borderColor: C.purple500 },
  radioOff: { borderWidth: 2, borderColor: '#e0dee5' },
  passPrice: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  checkPress: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14 },
  checkBox: { width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  checkBoxSm: { width: 28, height: 28, borderRadius: 7 },
  checkOn: { backgroundColor: C.purple500, borderColor: C.purple500 },
  checkOff: { backgroundColor: C.white, borderColor: C.neutral300 },
  checkLabel: { flex: 1, minWidth: 0 },
  checkTrailing: { justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flexShrink: 0 },
  rowValue: { flexShrink: 1, textAlign: 'right' },
  divider: { height: 1, backgroundColor: C.neutral200 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 32,
    paddingHorizontal: 40,
    paddingVertical: 28,
    borderRadius: 32,
    backgroundColor: '#4b3cb8',
    ...webOnly({ backgroundImage: 'linear-gradient(95deg, #4646c8 0%, #512fa8 100%)' }),
  },
  noticeSm: { flexWrap: 'wrap', gap: 16, paddingHorizontal: 20, paddingVertical: 20, borderRadius: 24 },
  calendar: { width: 120, height: 120, borderRadius: 24, overflow: 'hidden', backgroundColor: C.white },
  calendarSm: { width: 76, height: 76, borderRadius: 16 },
  calendarHead: { height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffdb5c' },
  calendarHeadSm: { height: 24 },
  calendarBody: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  noticeCopy: { flex: 1, minWidth: 180, gap: 6 },
  dday: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 999, backgroundColor: '#ffdb5c' },
  ddaySm: { paddingHorizontal: 18, paddingVertical: 8 },
  sky: { gap: 6, paddingHorizontal: 28, paddingVertical: 22, borderRadius: 24, borderWidth: 1, borderColor: C.skyblue200, backgroundColor: C.skyblue50 },
  skySm: { paddingHorizontal: 18, paddingVertical: 16, borderRadius: 18 },
  pinkBox: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, backgroundColor: C.pink100 },
  red: { color: RED },
  skyStrong: { paddingHorizontal: 24, paddingVertical: 20, borderRadius: 16, borderColor: '#78c4fa' /* Skyblue 400 */, backgroundColor: C.skyblue100 },
  chip: { alignSelf: 'center', height: 28, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.green50 },
  chipText: { color: C.green600 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  backLg: { paddingBottom: 24 },
  backIcon: { width: 22, height: 22 },
  backIconSm: { width: 18, height: 18 },
  pressed: { opacity: 0.85 },
  textLink: { alignSelf: 'flex-start' },
  onBrand: { color: C.neutral50 },
  buttonOff: { backgroundColor: C.neutral50, borderWidth: 1, borderColor: C.neutral200 },
  fieldButton: { height: 56, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, borderRadius: 999 },
  fieldButtonSm: { height: 46, paddingHorizontal: 18 },
  fieldButtonPrimary: { backgroundColor: C.purple500 },
  fieldButtonSecondary: { backgroundColor: C.white, borderWidth: 2, borderColor: C.purple200 },
  fieldButtonOff: { opacity: 0.45 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 32, flexWrap: 'wrap', paddingVertical: 4 },
});
