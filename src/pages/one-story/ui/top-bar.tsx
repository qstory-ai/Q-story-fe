import { Image, Pressable, Text, View } from 'react-native';

import { useAuth } from '@/entities/auth';
import { BrandLockup, Icon, storybookTheme, webColors } from '@/shared/ui';

import type { OneStoryRuntime } from '../model';
import type { UseDialogue } from '../model/use-dialogue';
import { playbackControls } from '../lib/playback-controls';
import { textScaleLabel, type ReaderTextScaleKey } from '../lib/reader-text-scale';
import { styles } from './styles';

// 반투명 버튼이 밝은 장면 위에 놓여도 읽히게 - readerControlBackground 위 Purple 200.
const TOP_ICON_COLOR = storybookTheme.color.accentOnDark;
// topControlButton은 시각적으로 38px로 촘촘하게 배치돼 있어(기존 gap 6~9px 유지),
// 터치 영역만 WCAG 44px 권장치에 가깝게 넓힌다 - 인접 버튼과는 겹치지 않는 선에서.
const TOP_CONTROL_HIT_SLOP = { top: 4, bottom: 4, left: 3, right: 3 };

/**
 * 넓은 화면: [로고+제목+회차] … [챕터][홈][채팅] [재생 컨트롤 4개] [N / M]
 * 휴대폰(isNarrow): [작은 로고 + "N화 · 제목" 한 줄] … [챕터][홈][채팅] [N / M]
 * 이야기 재생 중에는 OneStoryPage가 이 바 대신 PlayerChrome을 표시한다.
 */
export function TopBar({
  runtime,
  dialogue,
  onOpenChapters,
  textScaleKey,
  onCycleTextScale,
}: {
  runtime: OneStoryRuntime;
  dialogue: UseDialogue;
  /** 챕터 사이드바 토글 - 없으면(예: 스토리를 아직 안 시작해 챕터 개념이 없는 idle 화면) 버튼을 숨긴다. */
  onOpenChapters?: () => void;
  /** 지금 글씨 크기와 다음 크기로 바꾸기(lib/reader-text-scale) - 이야기 중에만 버튼을 보인다. */
  textScaleKey: ReaderTextScaleKey;
  onCycleTextScale: () => void;
}) {
  const {
    isWide,
    isNarrow,
    isParentReport,
    runtimeState,
    scene,
    parentReport,
    displayedSceneIndex,
    totalScenes,
    showPlaybackControls,
    openHomeMenu,
    closeParentReport,
  } = runtime;
  const inStory = runtimeState.status !== 'idle' && !isParentReport;
  const chapterCaption = inStory && scene?.title ? `${displayedSceneIndex + 1}화 · ${scene.title}` : null;
  const progressLabel = `${Math.min(displayedSceneIndex + 1, totalScenes)} / ${totalScenes}`;
  const compactLockup = isNarrow && !isParentReport;
  // TRY-03 수정안 - 가입 전 체험 리포트는 로고 옆에 "체험 독서 리포트", 오른쪽에 오늘 날짜를 둔다.
  const guest = useAuth().state.status !== 'authenticated';
  const today = new Date();
  const todayLabel = `${today.getMonth() + 1}월 ${today.getDate()}일`;

  return (
    <View
      style={[
        styles.topBar,
        isNarrow && styles.topBarNarrow,
        isParentReport && styles.reportTopBar,
      ]}
    >
      <View style={styles.topBarRow}>
      {/* 로고는 눌러도 아무 일도 없는 정적 표시 - 나가기는 오른쪽 홈 버튼(확인 모달) 한 길뿐이다(Q-34). */}
      <View style={[styles.brandLockup, compactLockup && styles.brandLockupNarrow]}>
        <View
          style={[
            styles.brandLogoFrame,
            compactLockup ? styles.brandLogoFrameNarrow : styles.brandWordmarkFrame,
            isParentReport && styles.reportBrandLogoFrame,
          ]}
        >
          {compactLockup ? (
            <Image
              source={{ uri: '/brand/qstory-mark.svg' }}
              resizeMode="contain"
              style={styles.brandLogoNarrow}
              accessibilityLabel="Q-Story 로고"
            />
          ) : (
            <BrandLockup size="mini" />
          )}
        </View>
        {compactLockup ? (
          // 폰에선 워드마크 대신 Q 마크만 두고 회차 캡션 한 줄만 - 이 자리에서 실제로 필요한
          // 정보는 "지금 몇 화, 무슨 장면인지"뿐이고 브랜드는 로고로 충분하다.
          <Text style={styles.storyTitleNarrow} numberOfLines={1}>
            {chapterCaption ?? parentReport.storyTitle}
          </Text>
        ) : (
          <View style={styles.brandTextLockup}>
            <Text
              style={[
                styles.storyTitle,
                isParentReport && styles.reportStoryTitle,
              ]}
              numberOfLines={1}
            >
              {isParentReport ? (guest ? '체험 독서 리포트' : '오늘의 질문 기록') : parentReport.storyTitle}
            </Text>
            {chapterCaption && (
              <Text style={styles.chapterTitle} numberOfLines={1}>
                {chapterCaption}
              </Text>
            )}
          </View>
        )}
      </View>
      <View style={styles.topRight}>
        {/* 홈은 오른쪽 버튼 묶음의 맨 왼쪽(챕터 앞) - 재생 컨트롤 사이에 끼면 아이가 "나가기"를
            찾기 어렵다. 홈 메뉴(계속 듣기 / 나가기)를 연다. */}
        {inStory && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="이야기 홈 메뉴"
            style={styles.topControlButton}
            hitSlop={TOP_CONTROL_HIT_SLOP}
            onPress={openHomeMenu}
          >
            <Icon name="home" size={16} color={TOP_ICON_COLOR} />
            {isWide && <Text style={styles.topControlText}>홈</Text>}
          </Pressable>
        )}
        {inStory && onOpenChapters && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="챕터 목록 열기"
            style={styles.topControlButton}
            hitSlop={TOP_CONTROL_HIT_SLOP}
            onPress={onOpenChapters}
          >
            <Icon name="book" size={16} color={TOP_ICON_COLOR} />
            {isWide && <Text style={styles.topControlText}>챕터</Text>}
          </Pressable>
        )}
        {/* 글씨 크기 - 반 수업에서 선생님이 아이들 자리에 맞춰 바로 키울 수 있게 늘 같은 자리에 둔다. */}
        {inStory && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`글씨 크기 ${textScaleLabel(textScaleKey)}, 눌러서 바꾸기`}
            style={styles.topControlButton}
            hitSlop={TOP_CONTROL_HIT_SLOP}
            onPress={onCycleTextScale}
          >
            <Text style={styles.topTextScaleGlyph}>가</Text>
            {isWide && <Text style={styles.topControlText}>글씨 {textScaleLabel(textScaleKey)}</Text>}
          </Pressable>
        )}
        {inStory && !dialogue.open && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${dialogue.character.displayName}에게 말하기`}
            // 장면 끝 쉼에는 "말해 봐" 안내와 함께 이 버튼을 강조한다.
            style={[styles.topControlButton, runtime.sceneEndActive && styles.topControlButtonHighlight]}
            hitSlop={TOP_CONTROL_HIT_SLOP}
            // 대화를 열면 낭독을 멈추고(use-dialogue openChat), 닫으면 멈춘 문장부터 이어 간다.
            onPress={() => void dialogue.openChat()}
          >
            <Icon name="chat" size={16} color={TOP_ICON_COLOR} />
            {isWide && (
              <Text style={styles.topControlText}>
                {dialogue.character.displayName}에게 말하기
              </Text>
            )}
          </Pressable>
        )}
        {/* 넓은 화면용 상단 재생 컨트롤. */}
        {!isNarrow && showPlaybackControls && (
          <View style={styles.topPlaybackControls}>
            {playbackControls(runtime).map((control) => {
              const text = isWide && <Text style={styles.topControlText}>{control.label}</Text>;
              const icon = (
                <Icon
                  name={control.icon}
                  size={15}
                  color={control.dim ? storybookTheme.color.onDarkMuted : TOP_ICON_COLOR}
                />
              );
              return (
                <Pressable
                  key={control.key}
                  accessibilityRole="button"
                  accessibilityLabel={control.accessibilityLabel}
                  style={[
                    styles.topControlButton,
                    control.primary && styles.topControlButtonPrimary,
                    // "다음 장면"은 한 화를 통째로 넘기니 다른 버튼과 떼어 둬 잘못 누르지 않게 한다.
                    control.key === 'next' && styles.topControlButtonApart,
                  ]}
                  hitSlop={TOP_CONTROL_HIT_SLOP}
                  onPress={control.onPress}
                >
                  {/* "다음 장면"만 글자가 앞, 화살표가 뒤 - 진행 방향을 가리키도록. */}
                  {control.key === 'next' ? (<>{text}{icon}</>) : (<>{icon}{text}</>)}
                </Pressable>
              );
            })}
          </View>
        )}
        {isParentReport && guest && !isNarrow ? (
          <Text style={{ fontSize: 17, lineHeight: 26, fontWeight: '700', color: webColors.neutral600, marginRight: 16 }}>{todayLabel}</Text>
        ) : null}
        {isParentReport ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="완주 화면으로 돌아가기"
            style={styles.reportBackButton}
            onPress={closeParentReport}
          >
            <Text style={styles.reportBackButtonText}>← 완주로</Text>
          </Pressable>
        ) : (
          <View
            style={[styles.progressPill, isNarrow && styles.progressPillNarrow]}
            accessibilityLabel={`${progressLabel} 회차`}
          >
            <Text style={styles.progressText}>{progressLabel}</Text>
          </View>
        )}
      </View>
      </View>
    </View>
  );
}
