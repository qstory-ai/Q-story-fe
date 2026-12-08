import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { trackLandingCta, trackLandingView } from '@/entities/analytics';
import { markTutorialSeen } from '@/shared/lib';
import { Icon, WebPillButton, webColors } from '@/shared/ui';
import { RoleStepHeading, RoleStepLayout } from '@/widgets/role-step-layout';


const BULLETS = [
  '등장인물과 질문·대화하기',
  '질문에서 새로운 이야기가 이어지기',
  '아이의 질문·생각을 리포트로 확인하기',
];

/**
 * IA "튜토리얼" - 방문자가 앱을 처음 열 때 한 번 뜨는 소개. 서비스 소개는 이 화면 한 곳에서만 한다 - 예전의
 * 3장 슬라이드·가입 화면의 환영 단계·가입 직후 캐러셀이 같은 소개를 반복해 한 화면으로 합쳤다(Q-36).
 * 보호자는 여기서 바로 보호자 가입 폼으로 간다(역할 선택 단계 생략). 어떤 버튼으로 떠나든 localStorage에
 * seen 마크가 남아 이후 재진입에는 뜨지 않는다(HomePage의 hasSeenTutorial 참고).
 * 모양은 선생님 시작 화면(TUT-S0·S1)과 같은 RoleStepLayout 틀 - 왼쪽에 소개 글, 오른쪽 흰 카드에 할 수 있는 일과 시작 버튼.
 */
export function TutorialPage() {
  const navigate = useNavigate();

  // 앱 안의 소개 화면 - 웹사이트 소개를 본 뒤 가입·로그인·둘러보기 중 어디로 가는지 본다(Q-40 UT).
  useEffect(() => {
    trackLandingView('tutorial');
  }, []);

  function completeTo(path: string) {
    markTutorialSeen();
    navigate(path);
  }

  return (
    <RoleStepLayout
      eyebrow="Q-Story 소개"
      title="아이의 호기심이 멈추지 않도록"
      description="우리 아이의 궁금증을 자극하고 질문과 생각을 이끄는 상호작용형 동화예요."
      footerAtBottom={false}
      footer={
        <>
          <WebPillButton
            label="보호자로 시작하기"
            arrow
            onPress={() => {
              trackLandingCta('tutorial_signup_parent');
              completeTo('/signup?role=parent');
            }}
          />
          <WebPillButton
            label="선생님·기관으로 시작하기"
            variant="secondary"
            onPress={() => {
              trackLandingCta('tutorial_signup_teacher');
              completeTo('/signup');
            }}
          />
        </>
      }
      after={
        <View style={styles.links}>
          <Pressable
            accessibilityRole="link"
            onPress={() => {
              trackLandingCta('tutorial_login');
              completeTo('/login');
            }}
            style={styles.link}
          >
            <Text style={styles.linkText}>이미 계정이 있어요</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="소개 건너뛰고 서재 둘러보기"
            onPress={() => {
              trackLandingCta('tutorial_skip');
              completeTo('/');
            }}
            hitSlop={8}
            style={styles.link}
          >
            <Text style={styles.linkText}>둘러보기 →</Text>
          </Pressable>
        </View>
      }
    >
      <RoleStepHeading>Q-Story에서 할 수 있는 일</RoleStepHeading>
      <View style={styles.bulletList}>
        {BULLETS.map((bullet) => (
          <View key={bullet} style={styles.bulletItem}>
            <View style={styles.bulletIcon}>
              <Icon name="check" size={18} color={webColors.purple500} />
            </View>
            <Text style={styles.bulletText}>{bullet}</Text>
          </View>
        ))}
      </View>
    </RoleStepLayout>
  );
}

const styles = StyleSheet.create({
  bulletList: { gap: 12 },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: webColors.purple200,
    backgroundColor: webColors.purple50,
  },
  bulletIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: webColors.white },
  bulletText: { flex: 1, fontSize: 18, lineHeight: 27, fontWeight: '700', color: webColors.neutral900 },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 24 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: webColors.neutral700, textDecorationLine: 'underline' },
});
