import { useEffect, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';
import { MT } from '@/widgets/mypage-layout';

/**
 * 배송 정보 바꾸기 창(MY-24)의 주소 찾기. 겨울 주문 화면(pages/winter-prereg/ui/winter-shipping.tsx)과 같은 카카오 우편번호 상자다.
 * 페이지끼리는 서로 가져다 쓸 수 없어(FSD) 같은 코드를 여기 한 벌 더 둔다. 고칠 때는 두 곳을 같이 고친다.
 * 스크립트를 못 불러오면 onFail로 알려 주소를 직접 적게 한다.
 */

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
function postcodeAddress(data: PostcodeData): string {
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
export function PostcodeSheet({ onPick, onClose, onFail }: { onPick: (zip: string, address: string) => void; onClose: () => void; onFail: () => void }) {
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
            <Text style={[MT.bodyMBold, styles.ink]}>주소 찾기</Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <Text style={[MT.bodySBold, styles.brand]}>닫기</Text>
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
  brand: { color: C.purple600 },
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
