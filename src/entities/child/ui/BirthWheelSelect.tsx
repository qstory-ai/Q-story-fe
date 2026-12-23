import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { createPortal } from 'react-dom';
import { Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Icon, webColors } from '@/shared/ui';
import { birthYearOptions } from '../model/age-band';

export type BirthWheelOption = { value: number | null; label: string };

type Props = {
  options: BirthWheelOption[];
  value: number | null;
  onChange: (value: number | null) => void;
  accessibilityLabel: string;
  placeholder?: string;
  /** 고른 값이 없을 때 목록을 열면 가운데 둘 값. */
  initialValue?: number | null;
  /** lg: 온보딩 PAR-01 크기(화면 배율 k), md: 마이페이지 입력칸 크기. */
  size?: 'lg' | 'md';
  k?: number;
  invalid?: boolean;
  /** 끝과 처음을 이어 돌리는 휠(월). 어디서 열어도 가운데 위아래 두 줄이 비지 않는다. */
  loop?: boolean;
};

/** 휠 한 줄 높이와 한 번에 보이는 줄 수 - 시안 PAR-01(2573:6440) 펼친 상태. */
const ROW = 48;
const VISIBLE = 5;
const PAD = 16;
const GAP = 8;
const WHEEL_HEIGHT = ROW * VISIBLE + PAD * 2 + 4;

type MenuRect = { left: number; width: number; top?: number; bottom?: number };

/**
 * 출생 연도·월 드롭다운. 시안 PAR-01에서 입력칸이 드롭다운으로 바뀌었다. 누르면 아래에 다섯 줄짜리 휠이 열리고
 * 가운데 줄(보라 띠)이 고른 값이다. 줄을 누르면 바로 고르고 닫힌다. 휠을 굴린 뒤 바깥을 누르면 가운데 값으로 정한다.
 *
 * <p>목록은 SelectField처럼 document.body에 포탈로 올린다. RNW View마다 stacking context가 생겨
 * 트리 안에 두면 아래 칸이 목록을 덮기 때문이다.
 */
export function BirthWheelSelect({
  options,
  value,
  onChange,
  accessibilityLabel,
  placeholder = '선택해 주세요',
  initialValue = null,
  size = 'lg',
  k = 1,
  invalid = false,
  loop = false,
}: Props) {
  const [menuRect, setMenuRect] = useState<MenuRect | null>(null);
  const triggerRef = useRef<ComponentRef<typeof Pressable>>(null);
  const open = menuRect !== null;
  const selected = options.find((option) => option.value === value) ?? null;
  const reposition = useCallback(() => setMenuRect(measureMenuRect(triggerRef.current)), []);
  const lg = size === 'lg';

  return (
    <View>
      <Pressable
        ref={triggerRef}
        accessibilityRole="button"
        accessibilityLabel={selected ? `${accessibilityLabel} ${selected.label}` : accessibilityLabel}
        aria-expanded={open}
        aria-invalid={invalid}
        onPress={() => (open ? setMenuRect(null) : reposition())}
        style={[
          styles.trigger,
          lg
            ? { height: Math.round(77.76 * k), paddingHorizontal: Math.round(24 * k), borderRadius: Math.round(32 * k) }
            : styles.triggerMd,
          open ? styles.triggerOpen : invalid ? styles.triggerInvalid : null,
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.value,
            { fontSize: lg ? Math.round(22 * k) : 16, lineHeight: lg ? Math.round(32 * k) : 24 },
            selected?.value != null ? styles.valueOn : styles.placeholder,
          ]}
        >
          {selected?.value != null ? selected.label : placeholder}
        </Text>
        <View style={open ? styles.chevronUp : null}>
          <Icon name="chevronDown" size={lg ? Math.round(28 * k) : 20} color={open ? webColors.purple500 : webColors.neutral700} />
        </View>
      </Pressable>
      {open ? (
        <WheelMenu
          rect={menuRect}
          onReposition={reposition}
          options={options}
          loop={loop}
          value={value ?? initialValue}
          onClose={(next) => {
            setMenuRect(null);
            if (next !== undefined && next !== value) onChange(next);
          }}
        />
      ) : null}
    </View>
  );
}

function measureMenuRect(trigger: ComponentRef<typeof Pressable> | null): MenuRect | null {
  const node = trigger as unknown as HTMLElement | null;
  if (!node?.getBoundingClientRect || typeof window === 'undefined') return null;
  let rect = node.getBoundingClientRect();
  // 아래 자리가 모자라면 먼저 칸을 화면 가운데로 올려 본다. 위로 열면 바로 위 이름 칸을 가렸다(QA 12-23).
  if (window.innerHeight - rect.bottom < WHEEL_HEIGHT + GAP && typeof node.scrollIntoView === 'function') {
    node.scrollIntoView({ block: 'center' });
    rect = node.getBoundingClientRect();
  }
  const spaceBelow = window.innerHeight - rect.bottom;
  // 아래가 모자라고 위가 더 넓으면 위로 연다(화면 하단에서 휠이 잘리지 않게).
  if (spaceBelow < WHEEL_HEIGHT + GAP && rect.top > spaceBelow) {
    return { left: rect.left, width: rect.width, bottom: window.innerHeight - rect.top + GAP };
  }
  return { left: rect.left, width: rect.width, top: rect.bottom + GAP };
}

function WheelMenu({
  rect,
  onReposition,
  options,
  loop,
  value,
  onClose,
}: {
  rect: MenuRect;
  onReposition: () => void;
  options: BirthWheelOption[];
  loop: boolean;
  value: number | null;
  /** next가 undefined면 값을 바꾸지 않고 닫는다. */
  onClose: (next?: number | null) => void;
}) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const wheelRef = useRef<ComponentRef<typeof View>>(null);
  const count = options.length;
  // 이어 도는 휠은 목록을 세 벌 깔고 가운데 벌에서 시작한다. 위아래 벌이 끝과 처음을 이어 보여 준다.
  const rows = loop ? [...options, ...options, ...options] : options;
  const baseIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const startIndex = loop ? count + baseIndex : baseIndex;
  const [center, setCenter] = useState(startIndex);
  const scrolled = useRef(false);

  // 열 때 고른 값을 가운데 띠에 맞춘다.
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ y: startIndex * ROW, animated: false });
  }, [startIndex]);

  useEffect(() => {
    function onScroll(event: Event) {
      // 휠 자체를 굴릴 때는 위치가 그대로다.
      const node = wheelRef.current as unknown as HTMLElement | null;
      if (node && event.target instanceof Node && node.contains(event.target)) return;
      onReposition();
    }
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onReposition);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onReposition);
    };
  }, [onReposition]);

  function onWheelScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.round(event.nativeEvent.contentOffset.y / ROW);
    let next = Math.min(Math.max(index, 0), rows.length - 1);
    // 위나 아래 벌로 반 바퀴 넘게 가면 같은 값이 있는 가운데 벌로 몰래 옮긴다. 보이는 줄은 똑같아서 티가 나지 않는다.
    if (loop && (next < count / 2 || next >= count * 2 + count / 2)) {
      const shift = next < count / 2 ? count : -count;
      next += shift;
      scrollRef.current?.scrollTo({ y: event.nativeEvent.contentOffset.y + shift * ROW, animated: false });
    }
    if (next % count !== baseIndex) scrolled.current = true;
    setCenter(next);
  }

  const menu = (
    <>
      <Pressable
        accessibilityElementsHidden
        style={[StyleSheet.absoluteFill, styles.backdrop] as never}
        onPress={() => onClose(scrolled.current ? options[center % count]?.value : undefined)}
      />
      <View ref={wheelRef} accessibilityRole="menu" style={[styles.wheel, { position: 'fixed', ...rect } as never]}>
        {/* 가운데 줄 뒤의 보라 띠 - 고른 값 자리. */}
        <View pointerEvents="none" style={styles.band} />
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onWheelScroll}
        >
          {rows.map((option, index) => {
            const distance = Math.abs(index - center);
            return (
              <Pressable
                key={`${Math.floor(index / count)}-${option.value ?? 'none'}`}
                accessibilityRole="menuitem"
                aria-selected={option.value === value}
                onPress={() => onClose(option.value)}
                style={styles.row}
              >
                <Text style={distance === 0 ? styles.rowCenter : distance === 1 ? styles.rowNear : styles.rowFar}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </>
  );

  if (typeof document === 'undefined') return menu;
  return createPortal(menu, document.body);
}

/** 출생 연도 휠 목록 - 위가 먼저 난 해. 연도 입력 규칙(2~14세)과 같은 범위이고, 예전 값이 범위 밖이면 끼워 넣는다. */
export function birthYearWheelOptions(current?: number | null): BirthWheelOption[] {
  const years = birthYearOptions(2, 14);
  if (current && !years.includes(current)) years.push(current);
  return years.sort((a, b) => a - b).map((year) => ({ value: year, label: `${year}년` }));
}

/** 출생 월 휠 목록. optional이면 맨 위에 "선택 안 함"을 둔다(마이페이지는 월이 선택 항목). */
export function birthMonthWheelOptions(optional = false): BirthWheelOption[] {
  const months: BirthWheelOption[] = Array.from({ length: 12 }, (_, index) => ({ value: index + 1, label: `${index + 1}월` }));
  return optional ? [{ value: null, label: '선택 안 함' }, ...months] : months;
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: webColors.neutral50,
    borderWidth: 1,
    borderColor: webColors.neutral200,
  },
  triggerMd: { minHeight: 54, borderRadius: 20, paddingHorizontal: 20, borderWidth: 1.5 },
  triggerOpen: { backgroundColor: webColors.white, borderWidth: 2, borderColor: webColors.purple500 },
  triggerInvalid: { borderColor: webColors.error },
  value: { flex: 1, minWidth: 0 },
  valueOn: { color: webColors.neutral900, fontWeight: '700' },
  placeholder: { color: webColors.neutral500, fontWeight: '400' },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  backdrop: { position: 'fixed', zIndex: 1000 } as never,
  wheel: {
    zIndex: 1001,
    height: WHEEL_HEIGHT,
    padding: PAD,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: webColors.purple500,
    backgroundColor: webColors.white,
    boxShadow: '0px 8px 24px rgba(117, 80, 211, 0.16)',
  } as object,
  band: {
    position: 'absolute',
    left: PAD,
    right: PAD,
    top: PAD + ROW * 2,
    height: ROW,
    borderRadius: 9999,
    backgroundColor: webColors.purple50,
  },
  scroll: { height: ROW * VISIBLE, scrollSnapType: 'y mandatory' } as object,
  // 처음·마지막 값도 가운데 띠에 올 수 있게 위아래에 두 줄씩 비운다.
  scrollContent: { paddingVertical: ROW * 2 },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center', scrollSnapAlign: 'center' } as object,
  rowCenter: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: webColors.purple500 },
  rowNear: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: webColors.neutral500 },
  rowFar: { fontSize: 20, lineHeight: 30, fontWeight: '400', color: webColors.neutral300 },
});
