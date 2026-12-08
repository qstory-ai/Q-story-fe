import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RadioGroup, TextField, radius, semanticColors, shadow, storybookTheme } from '@/shared/ui';
import { listClassRosterByCode, type ClassRosterEntry } from '@/entities/auth';

import { rosterEntryLabel } from '../model/roster-label';

/**
 * not-needed: 명단에 같은 이름이 있거나(서버가 이름으로 잇는다) 명단이 비어 있다.
 * loading: 명단을 아직 불러오는 중. pending: 같은 이름이 없어 학부모가 골라야 한다.
 * student: 명단의 이 학생과 잇는다. 선생님이 보호자 번호 뒷자리를 적어 둔 학생이면(needsPhoneLast4) 보호자가
 * 넣은 4자리(phoneLast4)를 함께 보내고 서버가 비교한다(be 148). new: 명단에 없는 아이로 새로 올린다.
 */
export type RosterSelection =
  | { kind: 'not-needed' }
  | { kind: 'loading' }
  | { kind: 'pending' }
  | { kind: 'student'; id: string; needsPhoneLast4: boolean; phoneLast4: string }
  | { kind: 'new' };

/** 명단을 확인하는 중이거나 골라야 하는데 아직 안 골랐으면 가입·연결 버튼을 막는다. */
export function rosterSelectionBlocksSubmit(selection: RosterSelection): boolean {
  if (selection.kind === 'student') return selection.needsPhoneLast4 && !/^\d{4}$/.test(selection.phoneLast4);
  return selection.kind === 'loading' || selection.kind === 'pending';
}

const NEW_STUDENT = 'new';
const CLASS_CODE_PATTERN = /^[A-Z0-9]{4,16}$/;
/** 반 코드를 치는 동안 글자마다 조회하지 않는다. */
const ROSTER_FETCH_DELAY_MS = 300;

type RosterLoad = { code: string; entries: ClassRosterEntry[] };
/** 고른 값은 그때의 아이 이름에 묶는다 - 이름(형제 등)이 바뀌면 이전 선택을 이어 쓰지 않는다. */
type Choice = { name: string; value: string };

/** 서버의 findPendingClassmate와 같은 비교 - 공백과 대소문자는 무시한다. */
function normalizeName(name: string) {
  return name.replace(/\s+/g, '').toLowerCase();
}

/**
 * 선생님이 미리 올린 반 명단을 보여 주고 학부모가 우리 아이 이름을 눌러 고르게 한다. 같은 이름이 있으면 보호자 번호
 * 뒷자리로 구분한다. onPickName을 주면(아직 아이 프로필이 없는 학부모) 고른 이름으로 아이 이름 칸을 채운다.
 * 이름을 직접 적었는데 명단에 딱 한 명 같은 이름이 있으면 서버가 그 학생과 잇는다. 같은 이름이 없거나 여럿이면
 * "명단의 학생" 또는 "명단에 없어요" 중 하나를 꼭 고르게 한다. 고르지 않고 가입하면 명단에 같은 아이가 한 명 더 생긴다.
 */
export function RosterStudentPicker({
  classCode,
  childName,
  onChange,
  onPickName,
}: {
  classCode: string;
  childName: string;
  onChange: (selection: RosterSelection) => void;
  onPickName?: (name: string) => void;
}) {
  const code = classCode.trim().toUpperCase();
  const [roster, setRoster] = useState<RosterLoad | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [phone, setPhone] = useState<{ id: string; value: string } | null>(null);
  const validCode = CLASS_CODE_PATTERN.test(code);

  useEffect(() => {
    if (!validCode) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      listClassRosterByCode(code)
        .then((entries) => {
          if (!cancelled) setRoster({ code, entries });
        })
        // 명단을 못 불러오면 예전처럼 이름으로만 잇는다 - 가입 자체를 막지는 않는다.
        .catch(() => {
          if (!cancelled) setRoster({ code, entries: [] });
        });
    }, ROSTER_FETCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, validCode]);

  const loaded = roster?.code === code;
  const entries = loaded ? roster.entries : [];
  const wanted = normalizeName(childName);
  const loading = wanted.length > 0 && validCode && !loaded;
  const sameNameCount = entries.filter((entry) => normalizeName(entry.name) === wanted).length;
  // 같은 이름이 딱 한 명이면 서버가 이름으로 잇는다. 없거나 둘 이상이면 학부모가 골라야 한다.
  const needsPick = wanted.length > 0 && entries.length > 0 && sameNameCount !== 1;
  // 다른 아이 이름으로 바뀌었거나 고른 학생이 명단에서 사라졌으면 선택도 없던 것으로 본다.
  const chosen = choice && choice.name === wanted ? choice.value : null;
  const effectiveChoice = chosen === NEW_STUDENT || entries.some((entry) => entry.id === chosen) ? chosen : null;

  const chosenEntry = entries.find((entry) => entry.id === effectiveChoice) ?? null;
  const needsPhoneLast4 = chosenEntry?.hasPhoneLast4 === true;
  const phoneLast4 = chosenEntry && phone?.id === chosenEntry.id ? phone.value : '';

  const selection = useMemo<RosterSelection>(() => {
    if (loading) return { kind: 'loading' };
    // 명단에서 직접 누른 학생은 같은 이름이 있어도 그 학생과 잇는다.
    if (effectiveChoice && effectiveChoice !== NEW_STUDENT) {
      return { kind: 'student', id: effectiveChoice, needsPhoneLast4, phoneLast4 };
    }
    if (!needsPick) return { kind: 'not-needed' };
    if (effectiveChoice === NEW_STUDENT) return { kind: 'new' };
    return { kind: 'pending' };
  }, [loading, needsPick, effectiveChoice, needsPhoneLast4, phoneLast4]);
  const selectionKey = selection.kind === 'student' ? `student:${selection.id}:${selection.phoneLast4}` : selection.kind;

  useEffect(() => {
    onChange(selection);
    // selectionKey가 바뀔 때만 알린다 - 객체 identity로 의존하면 매 렌더마다 부모 상태를 건드린다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey]);

  if (entries.length === 0) return null;

  function pick(value: string) {
    const entry = entries.find((candidate) => candidate.id === value);
    if (entry && onPickName) {
      // 이름 칸을 명단 이름으로 채우고, 선택은 그 이름에 묶는다.
      onPickName(entry.name);
      setChoice({ name: normalizeName(entry.name), value });
      return;
    }
    setChoice({ name: wanted, value });
  }

  const body =
    needsPick && sameNameCount > 1
      ? '같은 이름이 여러 명 있어요. 출석 번호를 보고 우리 아이를 눌러 주세요.'
      : needsPick
        ? '적어 주신 이름이 명단에 없어요. 명단에 다른 이름(별명 등)으로 올라가 있다면 그 이름을 눌러 주세요.'
        : '선생님이 미리 올린 명단이에요. 우리 아이 이름을 누르면 바로 연결돼요.';

  return (
    <View style={styles.box}>
      <Text style={styles.title}>선생님 명단에서 우리 아이를 골라 주세요</Text>
      <Text style={styles.body}>{body}</Text>
      <RadioGroup
        accessibilityLabel="선생님 명단에서 우리 아이 고르기"
        value={effectiveChoice}
        onChange={pick}
        options={[
          ...entries.map((entry, index) => ({ value: entry.id, label: rosterEntryLabel(entry, index + 1) })),
          ...(needsPick
            ? [{ value: NEW_STUDENT, label: '명단에 없어요 · 새로 올리기', description: '선생님 명단에 우리 아이가 새로 추가돼요.' }]
            : []),
        ]}
      />
      {chosenEntry && needsPhoneLast4 ? (
        <TextField
          label="보호자 연락처 뒤 4자리"
          description="선생님이 적어 둔 번호와 같으면 우리 아이와 연결돼요."
          value={phoneLast4}
          onChangeText={(text) => setPhone({ id: chosenEntry.id, value: text.replace(/\D/g, '').slice(0, 4) })}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={4}
          placeholder="예: 1234"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: storybookTheme.spacing.sm,
    padding: storybookTheme.spacing.md,
    // 보호자 화면과 같은 흰 패널(radius 24, 옅은 테두리·그림자).
    borderRadius: radius[24],
    borderWidth: 1,
    borderColor: semanticColors.light.border.secondary,
    backgroundColor: semanticColors.light.bg.primary,
    ...shadow(1),
  },
  title: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardTitle,
  },
  body: {
    fontSize: storybookTheme.type.xs,
    lineHeight: storybookTheme.type.xs * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onCardBody,
  },
});
