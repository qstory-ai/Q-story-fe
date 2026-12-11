import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon, webColors, type WebText } from '@/shared/ui';

/** 휠에 한 번에 보이는 줄 수 - 가운데가 고른 값, 위아래 두 줄씩. */
const VISIBLE_ROWS = 5;

/**
 * PAR-01 출생 연도·월 선택(시안 1974:837). 입력칸처럼 생긴 버튼을 누르면 바로 아래에 스크롤 휠이 열린다.
 * 휠을 굴리면 가운데 줄 값이 바로 고른 값이 되고, 줄을 누르면 그 값으로 정하고 닫힌다.
 * 바깥을 누르거나 Esc를 눌러도 닫힌다. 열려 있는 동안 칸 테두리가 보라색이고 꺾쇠가 위를 본다.
 */
export function ScrollPickerField<T extends number>({
  k,
  text,
  label,
  options,
  value,
  defaultValue,
  format,
  placeholder,
  open,
  onOpen,
  onClose,
  onChange,
  invalid = false,
}: {
  k: number;
  text: WebText;
  label: string;
  /** 위에서 아래로 보일 순서(오름차순). */
  options: readonly T[];
  value: T | null;
  /** 아직 고르지 않았을 때 휠을 열면 가운데에 둘 값. */
  defaultValue: T;
  format: (option: T) => string;
  placeholder: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onChange: (next: T) => void;
  invalid?: boolean;
}) {
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const wheelRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const row = Math.round(48 * k);
  const selectedIndex = value === null ? -1 : options.indexOf(value);

  // 바깥 누르기·Esc로 닫기(웹 전용 앱이라 document를 쓴다).
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const root = rootRef.current as unknown as HTMLElement | null;
    const onPointer = (event: PointerEvent) => {
      if (root && event.target instanceof Node && !root.contains(event.target)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  // 열릴 때 고른 값이 가운데 오게 휠 위치를 맞춘다.
  useEffect(() => {
    if (!open || selectedIndex < 0) return;
    const frame = requestAnimationFrame(() => wheelRef.current?.scrollTo({ y: selectedIndex * row, animated: false }));
    return () => cancelAnimationFrame(frame);
    // 열린 순간에만 맞춘다. 굴리는 중에는 사용자가 움직인 위치를 따른다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, row]);

  const toggle = () => {
    if (open) {
      onClose();
      return;
    }
    if (value === null) onChange(defaultValue);
    onOpen();
  };

  return (
    <View ref={rootRef} style={[styles.root, open && styles.rootOpen]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} ${value === null ? '고르지 않음' : format(value)}`}
        aria-expanded={open}
        onPress={toggle}
        style={[
          styles.field,
          { height: Math.round(77.76 * k), paddingHorizontal: Math.round(24 * k), borderRadius: Math.round(32 * k) },
          open ? styles.fieldOpen : styles.fieldClosed,
          invalid && !open && styles.fieldInvalid,
        ]}
      >
        <Text style={[text.bodyL, value === null ? styles.placeholder : styles.value]} numberOfLines={1}>
          {value === null ? placeholder : format(value)}
        </Text>
        <View style={open && styles.chevronUp}>
          <Icon name="chevronDown" size={Math.round(28 * k)} color={webColors.neutral700} strokeWidth={2.4} />
        </View>
      </Pressable>

      {open ? (
        <View
          style={[
            styles.popup,
            { marginTop: Math.round(12 * k), padding: Math.round(16 * k), borderRadius: Math.round(36 * k) },
          ]}
        >
          <View
            pointerEvents="none"
            style={[
              styles.band,
              { height: row, borderRadius: Math.round(24 * k), left: Math.round(10 * k), right: Math.round(16 * k), marginTop: -row / 2 },
            ]}
          />
          <ScrollView
            ref={wheelRef}
            accessibilityRole="radiogroup"
            accessibilityLabel={label}
            style={[styles.wheel, { height: row * VISIBLE_ROWS }]}
            contentContainerStyle={{ paddingVertical: row * 2 }}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={(event) => {
              const index = Math.round(event.nativeEvent.contentOffset.y / row);
              const option = options[Math.min(options.length - 1, Math.max(0, index))];
              if (option !== undefined && option !== value) onChange(option);
            }}
          >
            {options.map((option, index) => {
              const distance = selectedIndex < 0 ? 2 : Math.abs(index - selectedIndex);
              const tone = distance === 0 ? text.h4 : distance === 1 ? { ...text.bodyL, fontWeight: '700' as const } : text.bodyM;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  aria-checked={distance === 0}
                  accessibilityLabel={format(option)}
                  onPress={() => {
                    onChange(option);
                    onClose();
                  }}
                  style={[styles.row, { height: row }]}
                >
                  <Text style={[tone, distance === 0 ? styles.rowOn : distance === 1 ? styles.rowNear : styles.rowFar]}>
                    {format(option)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'relative' },
  rootOpen: { zIndex: 20 },
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fieldClosed: { backgroundColor: webColors.neutral50, borderWidth: 1, borderColor: webColors.neutral200 },
  fieldOpen: { backgroundColor: webColors.white, borderWidth: 3, borderColor: webColors.purple500 },
  fieldInvalid: { borderColor: webColors.error },
  value: { color: webColors.neutral900, fontWeight: '700' },
  placeholder: { color: webColors.neutral500 },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  popup: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: webColors.white,
    borderWidth: 3,
    borderColor: webColors.purple500,
    boxShadow: '0px 12px 32px 0px rgba(69, 41, 140, 0.18)',
  } as object,
  band: { position: 'absolute', top: '50%', backgroundColor: webColors.purple50 },
  wheel: { scrollSnapType: 'y mandatory' } as object,
  row: { alignItems: 'center', justifyContent: 'center', scrollSnapAlign: 'center' } as object,
  rowOn: { color: webColors.purple500 },
  rowNear: { color: webColors.neutral500 },
  rowFar: { color: webColors.neutral300 },
});
