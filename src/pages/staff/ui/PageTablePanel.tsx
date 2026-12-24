import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { storybookTheme } from '@/shared/ui';
import { describeStoryLoadFailure, refetchStoryPackage, type StoryRuntimePackage } from '@/entities/story';

import { buildPageTable, type PageTableRow } from '../model/page-table';

type Props = { token: string; storyId: string };

type TableState =
  | { status: 'closed' }
  | { status: 'loading' }
  | { status: 'ready'; rows: PageTableRow[]; pkg: StoryRuntimePackage }
  | { status: 'error'; message: string };

/**
 * 쪽별 장면표. 아이가 읽는 것과 같은 GET /v1/stories/{id}/content를 불러와 그림과 문장을 쪽마다 늘어놓는다.
 * STAFF는 공개일 전에도 내용을 받을 수 있다. 그림이 많아서 펼칠 때만 불러온다.
 */
export function PageTablePanel({ token, storyId }: Props) {
  const [table, setTable] = useState<TableState>({ status: 'closed' });

  const open = useCallback(() => {
    setTable({ status: 'loading' });
    refetchStoryPackage(storyId, { token })
      .then((pkg) => setTable({ status: 'ready', rows: buildPageTable(pkg.presentation.scenes), pkg }))
      .catch((failure: unknown) => setTable({ status: 'error', message: describeStoryLoadFailure(failure).message }));
  }, [token, storyId]);

  return (
    <View style={styles.card}>
      <Pressable
        onPress={table.status === 'ready' ? () => setTable({ status: 'closed' }) : open}
        accessibilityRole="button"
        style={styles.toggle}
      >
        <Text style={styles.heading}>쪽별 장면표</Text>
        <Text style={styles.link}>{table.status === 'ready' ? '접기' : '펼치기'}</Text>
      </Pressable>
      {table.status === 'loading' && <ActivityIndicator />}
      {table.status === 'error' && <Text style={styles.error}>{table.message}</Text>}
      {table.status === 'ready' && (
        <>
          <Text style={styles.meta}>
            {table.rows.length}쪽 · 장면 {table.pkg.presentation.scenes.length}개
          </Text>
          {table.rows.map((row) => (
            <View key={row.visualId} style={styles.row}>
              <View style={styles.thumbColumn}>
                <Image
                  source={table.pkg.illustrationForAssetId(row.assetId)}
                  style={styles.thumb}
                  resizeMode="cover"
                  accessibilityLabel={`${row.page}쪽 삽화`}
                />
                <Text style={styles.meta}>
                  {row.page}쪽 · {row.assetId}
                </Text>
              </View>
              <View style={styles.textColumn}>
                <Text style={styles.meta}>{row.sceneTitle}</Text>
                {row.lines.map((line, index) => (
                  <Text key={index} style={styles.line}>
                    {line.speaker === 'NARRATOR' ? '' : `${line.speaker}: `}
                    {line.text}
                  </Text>
                ))}
                {row.questionSlots.length > 0 && <Text style={styles.question}>질문 {row.questionSlots.join(', ')}</Text>}
              </View>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 14,
    borderRadius: storybookTheme.radius.card,
    backgroundColor: storybookTheme.color.surfaceWhite,
    borderWidth: 1,
    borderColor: storybookTheme.color.lightCardBorder,
  },
  toggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { fontSize: storybookTheme.type.md, fontWeight: '600', color: storybookTheme.color.onCardTitle },
  link: { fontSize: storybookTheme.type.sm, fontWeight: '500', color: storybookTheme.color.linkOnLight },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: storybookTheme.color.lightCardBorder,
  },
  thumbColumn: { width: 160, gap: 4 },
  thumb: { width: 160, height: 90, borderRadius: 6, backgroundColor: storybookTheme.color.shellBackground },
  textColumn: { flex: 1, gap: 4 },
  line: { fontSize: storybookTheme.type.sm, color: storybookTheme.color.onCardTitle },
  question: { fontSize: storybookTheme.type.xxs, color: storybookTheme.status.warning.text },
  meta: { fontSize: storybookTheme.type.xxs, color: storybookTheme.color.onLightMuted },
  error: { fontSize: storybookTheme.type.sm, color: storybookTheme.color.error },
});
