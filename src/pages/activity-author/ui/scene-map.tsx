import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { kidColor } from '@/shared/ui';
import type { ScenePage } from '../model/scenes';

/** Selecting a stop never starts narration or the microphone. Actions belong to the selected stop. */
export function SceneMap({ groups, selected, viewed, titles, onSelect, onOpen, onEdit, onDone, doneLabel }: {
  groups: { scene: 1 | 2; pages: ScenePage[] }[]; selected: number; viewed: number[]; titles: string[];
  onSelect: (index: number) => void; onOpen: () => void; onEdit?: () => void; onDone?: () => void; doneLabel: string;
}) {
  const narrow = useWindowDimensions().width < 650;
  const current = groups[selected];
  const thought = current?.pages.find(page => page.turn !== null)?.text ?? current?.pages[0]?.text;
  const button = (label: string, onPress: () => void, primary = false) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 28, backgroundColor: primary ? kidColor.purple500 : kidColor.white, borderWidth: 2, borderColor: kidColor.purple500 }}>
      <Text style={{ fontSize: 18, fontWeight: '800', color: primary ? kidColor.white : kidColor.purple500 }}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32, alignItems: 'center', gap: 20 }}>
      <Text style={{ fontSize: 20, fontWeight: '800', textAlign: 'center' }}>가 보고 싶은 장면을 골라 봐!</Text>
      <View style={{ width: '100%', maxWidth: 1000, flexDirection: narrow ? 'column' : 'row', alignItems: 'center', gap: 12 }}>
        {groups.map((group, index) => {
          const picture = group.pages.find(page => page.imageUrl);
          const drawing = group.pages.some(page => page.drawing);
          return (
            <View key={group.scene} style={{ flex: narrow ? undefined : 1, width: narrow ? '100%' : undefined, flexDirection: narrow ? 'column' : 'row', alignItems: 'center', gap: 12 }}>
              {index > 0 ? <Text accessibilityElementsHidden style={{ fontSize: 28, color: kidColor.purple500 }}>{narrow ? '↓' : '→'}</Text> : null}
              <Pressable accessibilityRole="button" aria-pressed={index === selected} onPress={() => onSelect(index)}
                style={{ flex: narrow ? undefined : 1, width: narrow ? '100%' : undefined, borderWidth: 3, borderColor: index === selected ? kidColor.purple500 : kidColor.white, backgroundColor: kidColor.white, borderRadius: 24, padding: 16, gap: 10 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: kidColor.purple500 }}>{`장면 ${group.scene} · ${drawing ? '그리는 중' : viewed.includes(index) ? '봤어요' : '새 장면'}`}</Text>
                {picture?.imageUrl ? <Image source={{ uri: picture.imageUrl }} resizeMode="contain" style={{ width: '100%', height: narrow ? 140 : 180, borderRadius: 14 }} /> : null}
                <Text style={{ fontSize: 22, fontWeight: '800', color: kidColor.neutral900 }}>{titles[index]}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {thought ? <Text style={{ maxWidth: 800, fontSize: 18, lineHeight: 28, textAlign: 'center', color: kidColor.neutral900 }}>{thought}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        {current ? button('장면 보기', onOpen, true) : null}
        {onEdit ? button('고칠래', onEdit) : null}
        {onDone ? button(doneLabel, onDone) : null}
      </View>
    </ScrollView>
  );
}
