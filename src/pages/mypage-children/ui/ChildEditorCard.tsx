import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { StatusBanner, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { ageYearsFromBirthYear, trackBetaEvent } from '@/entities/analytics';
import {
  BirthWheelSelect,
  ChildPhotoField,
  SELECTABLE_CHILD_AVATARS,
  ageBandFromBirthYear,
  birthMonthWheelOptions,
  birthYearWheelOptions,
  defaultBirthYearForBand,
  findChildAvatar,
  useChildPhoto,
  useChildren,
  type Child,
  type ChildAvatarKey,
} from '@/entities/child';
import { MT, MyButton, MyCard, MyCardHeading, MyTextField, myText } from '@/widgets/mypage-layout';

/** 카드 안쪽 폭이 이보다 넓으면 PAR-01처럼 왼쪽 입력, 오른쪽 아바타·사진 두 칸으로 둔다. */
const TWO_COLUMN_MIN = 760;
const monthOptions = birthMonthWheelOptions(true);

/**
 * 아이 프로필 추가·편집 카드. 온보딩 PAR-01(1783:707)과 같은 구성이다 - 왼쪽에 아바타 미리보기와
 * 이름·출생 연도·출생 월, 오른쪽에 아바타 고르기와 사진. 동의는 온보딩에서 이미 받았으니 여기엔 없다.
 *
 * 저장 흐름은 예전 AddChildModal과 같다(addChild/editChild → 사진은 setChildPhoto, 새 아이면 child_registered).
 * 사진 업로드만 실패하면 만든 아이 id를 들고 있다가 다시 저장할 때 같은 아이를 고친다(중복 생성 방지).
 * 출생 월은 예전 프로필에 없을 수 있어 선택으로 둔다. 적으면 함께 저장한다(be 143).
 */
export function ChildEditorCard({ editing, onClose }: { editing: Child | null; onClose: () => void }) {
  const { addChild, editChild, setChildPhoto } = useChildren();
  const isEdit = editing !== null;
  // 사진은 undefined면 손대지 않은 것이다. 편집이면 지금 사진을 보여 주고, 바꾸거나 빼면 저장할 때 올린다.
  const savedPhoto = useChildPhoto(editing);
  const [photoDraft, setPhotoDraft] = useState<string | null | undefined>(undefined);
  const photo = photoDraft !== undefined ? photoDraft : savedPhoto.dataUrl;

  const [name, setName] = useState(editing?.name ?? '');
  // 출생연도가 없는 예전 프로필은 저장된 연령대의 가운데 나이로 채워 둔다.
  const [birthYear, setBirthYear] = useState<number | null>(() => (editing ? editing.birthYear ?? defaultBirthYearForBand(editing.ageBand) : null));
  const [birthMonth, setBirthMonth] = useState<number | null>(() => editing?.birthMonth ?? null);
  const [yearOptions] = useState(() => birthYearWheelOptions(birthYear));
  const [avatarKey, setAvatarKey] = useState<ChildAvatarKey>(
    (editing?.avatarKey as ChildAvatarKey) ?? SELECTABLE_CHILD_AVATARS[0].key,
  );
  const [createdChild, setCreatedChild] = useState<Child | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [width, setWidth] = useState(0);

  const nameInvalid = triedSubmit && name.trim().length === 0;
  const yearInvalid = triedSubmit && birthYear === null;
  const valid = name.trim().length > 0 && birthYear !== null;
  const twoColumn = width >= TWO_COLUMN_MIN;
  const preset = findChildAvatar(avatarKey);

  async function handleSubmit() {
    setTriedSubmit(true);
    if (!valid || submitting || birthYear === null) return;
    setSubmitting(true);
    setError(null);
    const ageBand = ageBandFromBirthYear(birthYear);
    const input = { name: name.trim(), birthYear, ageBand, avatarKey, ...(birthMonth !== null ? { birthMonth } : {}) };
    try {
      if (editing) {
        await editChild(editing.id, input);
        if (photoDraft !== undefined) await setChildPhoto(editing.id, photoDraft);
      } else {
        const created = createdChild ? await editChild(createdChild.id, input) : await addChild(input);
        setCreatedChild(created);
        if (!createdChild) void trackBetaEvent('child_registered', { age_years: ageYearsFromBirthYear(birthYear), age_band: ageBand });
        // Keep the created id for retry so a failed photo upload cannot create a duplicate child.
        if (photoDraft) {
          try { await setChildPhoto(created.id, photoDraft); }
          catch { throw new Error('아이 프로필은 만들었지만 사진을 저장하지 못했어요. 다시 저장해 주세요.'); }
        }
      }
      onClose();
    } catch (submitError: unknown) {
      setError(messageForError(submitError, isEdit ? '아이 프로필을 저장하지 못했어요.' : '아이 프로필을 만들지 못했어요.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MyCard style={styles.card}>
      <View accessibilityLabel={isEdit ? '아이 프로필 편집' : '아이 추가'} style={styles.inner}>
        <MyCardHeading icon={isEdit ? 'pencil' : 'plus'} title={isEdit ? `${editing.name} 프로필` : '새 아이 프로필'} />

        <View
          style={[styles.columns, twoColumn && styles.columnsRow]}
          onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
        >
          <View style={[styles.left, twoColumn && styles.leftWide]}>
            <View style={[styles.preview, { backgroundColor: preset.tint ?? C.orange100 }]}>
              {preset.image ? (
                <Image source={{ uri: preset.image }} resizeMode="contain" accessibilityLabel={`${preset.label} 아바타`} style={styles.previewImage} />
              ) : (
                <Text style={styles.previewEmoji}>{preset.emoji}</Text>
              )}
            </View>
            <MyTextField
              label="아이 이름 또는 별명"
              required
              value={name}
              onChangeText={setName}
              placeholder="예) 민준"
              maxLength={40}
              errorText={nameInvalid ? '이름이나 별명을 적어 주세요.' : undefined}
            />
            <View style={[styles.pair, width > 0 && width < 420 && styles.pairStack]}>
              {/* 시안 PAR-01(2573:6440)처럼 연도·월은 드롭다운 휠에서 고른다. 월은 여기서도 선택 항목이다. */}
              <View style={styles.pairItem}>
                <Text style={styles.label}>
                  출생 연도<Text style={styles.required} aria-hidden>{' *'}</Text>
                </Text>
                <BirthWheelSelect size="md" options={yearOptions} value={birthYear} onChange={setBirthYear}
                  initialValue={defaultBirthYearForBand('6-7')} placeholder="연도 선택" accessibilityLabel="출생 연도" invalid={yearInvalid} />
                {yearInvalid ? <Text style={styles.fieldError}>출생 연도를 골라 주세요.</Text> : null}
              </View>
              <View style={styles.pairItem}>
                <Text style={styles.label}>
                  출생 월 <Text style={myText.muted}>(선택)</Text>
                </Text>
                <BirthWheelSelect size="md" options={monthOptions} loop value={birthMonth} onChange={setBirthMonth}
                  initialValue={1} placeholder="월 선택" accessibilityLabel="출생 월" />
              </View>
            </View>
          </View>

          <View style={[styles.right, twoColumn && styles.rightWide]}>
            <Text style={styles.label}>
              아바타 <Text style={myText.muted}>(선택)</Text>
            </Text>
            <View accessibilityRole="radiogroup" style={styles.avatarGrid}>
              {SELECTABLE_CHILD_AVATARS.map((option) => {
                const selected = option.key === avatarKey;
                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="radio"
                    accessibilityLabel={option.label}
                    aria-checked={selected}
                    onPress={() => setAvatarKey(option.key)}
                    style={({ pressed }) => [
                      styles.avatarChoice,
                      { backgroundColor: option.tint, borderColor: selected ? C.purple500 : C.neutral200 },
                      pressed && styles.pressed,
                    ]}
                  >
                    {option.image ? <Image source={{ uri: option.image }} resizeMode="contain" style={styles.avatarImage} /> : null}
                    <Text style={[styles.avatarLabel, selected && styles.avatarLabelOn]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <ChildPhotoField value={photo} onChange={setPhotoDraft} loading={photoDraft === undefined && savedPhoto.status === 'loading'} disabled={submitting} />
          </View>
        </View>

        {error ? <StatusBanner variant="warning" label={error} /> : null}

        <View style={styles.actions}>
          <MyButton
            arrow
            label={submitting ? '저장 중…' : isEdit ? '저장' : '아이 추가하기'}
            onPress={() => { void handleSubmit(); }}
            loading={submitting}
            disabled={submitting}
          />
          <MyButton variant="outline" label="취소" onPress={onClose} disabled={submitting} />
        </View>
      </View>
    </MyCard>
  );
}

const styles = StyleSheet.create({
  card: { borderColor: C.purple500, borderWidth: 2 },
  inner: { gap: 24 },
  columns: { gap: 28 },
  columnsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 40 },
  left: { gap: 20 },
  leftWide: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  right: { gap: 16 },
  rightWide: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  preview: {
    alignSelf: 'center',
    width: 132,
    height: 132,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewImage: { width: 120, height: 120 },
  previewEmoji: { fontSize: 64 },
  pair: { flexDirection: 'row', gap: 16 },
  pairStack: { flexDirection: 'column' },
  pairItem: { flex: 1, minWidth: 0, gap: 8 },
  required: { color: C.orange700 },
  fieldError: { ...MT.caption, fontSize: 13, color: C.error },
  label: { ...MT.bodySBold, fontSize: 16, color: C.neutral900 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  avatarChoice: {
    width: 104,
    height: 78,
    borderRadius: 999,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  avatarImage: { width: 40, height: 36 },
  avatarLabel: { ...MT.caption, fontSize: 14, color: C.neutral700 },
  avatarLabelOn: { color: C.purple600, fontWeight: '700' },
  pressed: { opacity: 0.85 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
