# 승인된 구형 질문 초대 패널과 모바일 재생바 삭제

## 상태
채택

## 맥락
UI 점검에서 QuestionInvitePanel과 PlaybackDock의 자식 표시 조건이 부모 마운트 조건과 겹치지 않아 화면에 나타나지 않는 것을 확인했다. 삭제 후보를 제시한 뒤 사용자가 “확인된 구형 UI 2개 삭제”로 승인했다.

## 결정
승인한 두 컴포넌트와 전용 연결 코드만 삭제한다. 현재 QuestionInviteSpace, PlayerChrome, 공유 상태인 isPlaybackDockState/showPlaybackControls 및 낭독·질문 상태 전이는 유지한다. 라우트 페이지와 다른 구형 코드로 정리 범위를 넓히지 않는다.

## 작업 내용
- question-invite-panel.tsx와 playback-dock.tsx를 삭제하고 ReaderCard/OneStoryPage의 import와 render 연결을 제거했다.
- 해당 컴포넌트만 쓰던 질문 제목·안내·발화 표시와 도크 스타일을 제거했다. AwaitingChoicePanel도 쓰는 questionEyebrow는 유지했다.
- 구형 도크를 위한 showPlaybackDock와 하단 여백, shortLabel을 제거했다. 현재 플레이어와 상단 바가 쓰는 재생 컨트롤 정의는 유지했다.
- 구형 질문 초대 패널의 표시용 questionInviteSpeaking 상태와 setter만 제거했다. 낭독 요청·완료·취소·실패 복구 처리는 그대로 유지했다.
- 현재 UI 이름과 동작에 맞게 관련 주석 및 화면 검토 문서를 갱신했다.

## 확인 방법
- 삭제된 파일·전용 상태·스타일을 가리키는 소스 참조가 없는지 검색하고 typecheck, lint, 기존 테스트 617개, production build로 확인한다.
- HG 패키지와 저장 진행 fixture로 PC/모바일에서 초대 재생 중 마이크 비활성, 초대 완료 후 마이크 활성, 이어보기, 대화 열기, 일시정지/이어 듣기, 다음 장면을 검증한다.
- 기존 챕터 이동 브라우저 검사로 보호자·선생님·모바일 비로그인·키오스크·데모의 이동과 회차 유지를 확인한다.
- 개발 배포 후 같은 질문 초대/재생 제어 검사를 재실행한다. 브라우저 API fixture는 서비스 코드에 포함하지 않는다.
