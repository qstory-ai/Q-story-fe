import { useEffect, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';
import { type WinterShippingDraft, type WinterShippingField, shippingErrors } from '@/entities/winter-order';

import { WinterField, WinterFieldButton, tx, useWinterSize, useWinterText } from './winter-kit';

/**
 * 프리미엄 실물책 배송지 칸(PAY-02P "실물 모험책 받기"). 받는 분, 연락처, 받을 주소(주소 찾기 + 상세 주소).
 * 주소 찾기는 카카오 우편번호 서비스다(키 없음). 스크립트를 처음 누를 때 불러 화면 위 상자에 끼운다.
 * 앱 웹뷰에서 새 창이 막히지 않게 open() 대신 embed()를 쓴다. 스크립트를 못 불러오면 주소를 직접 적게 한다.
 * 사이트 보안 정책(vercel.json CSP)에 t1.kakaocdn.net/mapjsapi/(스크립트)와 postcode.map.kakao.com(프레임)을 열어 두었다.
 */
export function ShippingFields({
  draft,
  onChange,
  showErrors,
}: {
  draft: WinterShippingDraft;
  onChange: (next: WinterShippingDraft) => void;
  /** 주문을 눌렀는데 빈칸이 있을 때 켠다. 처음부터 빨간 글자를 보이지 않는다. */
  showErrors: boolean;
}) {
  const lg = useWinterSize() === 'lg';
  const t = useWinterText();
  const errors = showErrors ? shippingErrors(draft) : {};
  const [searching, setSearching] = useState(false);
  const [manual, setManual] = useState(false);
  const set = (field: WinterShippingField) => (value: string) => onChange({ ...draft, [field]: value });

  return (
    <View style={styles.gap16}>
      <View style={[styles.pair, !lg && styles.pairStack]}>
        <View style={styles.flex}>
          <WinterField label="받는 분" value={draft.name} onChangeText={set('name')} placeholder="이름" autoComplete="name" errorText={errors.name} maxLength={40} />
        </View>
        <View style={styles.flex}>
          <WinterField
            label="연락처"
            value={draft.phone}
            onChangeText={set('phone')}
            placeholder="010-0000-0000"
            autoComplete="tel"
            keyboardType="phone-pad"
            inputMode="tel"
            errorText={errors.phone}
            maxLength={13}
          />
        </View>
      </View>
      <WinterField
        label="받을 주소"
        value={draft.zip || draft.address ? `${draft.zip ? `(${draft.zip}) ` : ''}${draft.address}` : ''}
        placeholder={manual ? '아래에 우편번호와 주소를 적어 주세요' : '주소 찾기를 눌러 주세요'}
        readOnly
        errorText={manual ? undefined : errors.address}
        aside={<WinterFieldButton label="주소 찾기" onPress={() => setSearching(true)} />}
      />
      {manual ? (
        <View style={[styles.pair, !lg && styles.pairStack]}>
          <View style={styles.zip}>
            <WinterField label="우편번호" value={draft.zip} onChangeText={set('zip')} placeholder="00000" keyboardType="number-pad" inputMode="numeric" maxLength={5} />
          </View>
          <View style={styles.flex}>
            <WinterField label="주소" value={draft.address} onChangeText={set('address')} placeholder="도로명 주소" maxLength={200} errorText={errors.address} />
          </View>
        </View>
      ) : null}
      <WinterField label="상세 주소 (선택)" value={draft.addressDetail} onChangeText={set('addressDetail')} placeholder="동, 호수" maxLength={100} />
      {searching ? (
        <PostcodeSheet
          onPick={(zip, address) => {
            onChange({ ...draft, zip, address });
            setSearching(false);
          }}
          onClose={() => setSearching(false)}
          onFail={() => {
            setSearching(false);
            setManual(true);
          }}
        />
      ) : null}
      {manual ? <Text style={[t.hint, styles.muted]}>주소 찾기를 열지 못했어요. 우편번호와 주소를 직접 적어 주세요.</Text> : null}
    </View>
  );
}

const POSTCODE_SRC = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';

type PostcodeData = { zonecode: string; roadAddress: string; jibunAddress: string; autoRoadAddress?: string; autoJibunAddress?: string; buildingName?: string; apartment?: 'Y' | 'N' };
type PostcodeCtor = new (options: { oncomplete: (data: PostcodeData) => void; width: string; height: string }) => { embed: (el: HTMLElement) => void };

let loading: Promise<PostcodeCtor> | null = null;

function loadPostcode(): Promise<PostcodeCtor> {
  const found = postcodeCtor();
  if (found) return Promise.resolve(found);
  if (loading) return loading;
  loading = new Promise<PostcodeCtor>((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('no document'));
      return;
    }
    const script = document.createElement('script');
    script.src = POSTCODE_SRC;
    script.async = true;
    script.onload = () => {
      const ctor = postcodeCtor();
      if (ctor) resolve(ctor);
      else reject(new Error('postcode missing'));
    };
    script.onerror = () => reject(new Error('postcode load failed'));
    document.head.appendChild(script);
  }).catch((failure: unknown) => {
    loading = null;
    throw failure;
  });
  return loading;
}

function postcodeCtor(): PostcodeCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { kakao?: { Postcode?: PostcodeCtor }; daum?: { Postcode?: PostcodeCtor } };
  return w.kakao?.Postcode ?? w.daum?.Postcode ?? null;
}

/** 도로명 주소에 건물 이름을 붙인다. 카카오 안내 예시와 같은 모양이다. */
export function postcodeAddress(data: PostcodeData): string {
  const road = data.roadAddress || data.autoRoadAddress || '';
  const base = road || data.jibunAddress || data.autoJibunAddress || '';
  if (road && data.buildingName && data.apartment === 'Y') return `${base} (${data.buildingName})`;
  return base;
}

/** 뒤에 오는 카드들에 깔리지 않게 body 끝에 붙인다. document가 없으면(테스트 등) 제자리에 그린다. */
function OnTop({ children }: { children: ReactNode }) {
  return typeof document === 'undefined' ? <>{children}</> : createPortal(children, document.body);
}

/** 화면 위에 뜨는 주소 찾기 상자. 바깥이나 닫기를 누르면 닫힌다. */
function PostcodeSheet({ onPick, onClose, onFail }: { onPick: (zip: string, address: string) => void; onClose: () => void; onFail: () => void }) {
  const id = `postcode-${useId().replace(/:/g, '')}`;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    loadPostcode()
      .then((Postcode) => {
        const el = typeof document === 'undefined' ? null : document.getElementById(id);
        if (!alive || !el) return;
        new Postcode({
          width: '100%',
          height: '100%',
          oncomplete: (data) => onPick(data.zonecode, postcodeAddress(data)),
        }).embed(el);
        setReady(true);
      })
      .catch(() => alive && onFail());
    return () => {
      alive = false;
    };
    // 상자를 열 때 한 번만 끼운다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <OnTop>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="주소 찾기 닫기" />
        <View style={styles.sheet} accessibilityRole="none" aria-modal>
          <View style={styles.sheetHead}>
            <Text style={[tx(18, 26, '700'), styles.ink]}>주소 찾기</Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <Text style={[tx(16, 24, '700'), styles.brand]}>닫기</Text>
            </Pressable>
          </View>
          <View style={styles.frame}>
            {ready ? null : <ActivityIndicator style={styles.spinner} color={C.purple500} />}
            <View nativeID={id} style={styles.embed} />
          </View>
        </View>
      </View>
    </OnTop>
  );
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  muted: { color: C.neutral600 },
  brand: { color: C.purple600 },
  gap16: { gap: 16 },
  flex: { flex: 1, minWidth: 0 },
  zip: { width: 140 },
  pair: { flexDirection: 'row', gap: 12 },
  pairStack: { flexDirection: 'column', gap: 16 },
  backdrop: {
    position: 'fixed' as 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    backgroundColor: 'rgba(23, 20, 40, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: { width: '100%', maxWidth: 520, height: '80%', maxHeight: 620, borderRadius: 20, backgroundColor: C.white, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.neutral200 },
  frame: { flex: 1 },
  spinner: { position: 'absolute', top: 40, left: 0, right: 0 },
  embed: { flex: 1, width: '100%', height: '100%' },
});
