# qa-server-diff 브랜치 Vercel 배포 끄기

## 상태

적용

## 맥락

- qa-server-diff 워크플로는 server-diff.json 하나만 든 새 커밋을 qa-server-diff 브랜치에 강제 푸시한다(#327).
- Vercel은 배포할 커밋 안의 vercel.json을 읽는다. 이 커밋에는 vercel.json이 없어서 main·develop의 `"**": false` 설정이 적용되지 않았다.
- 그래서 Git에 연결된 Vercel 프로젝트 3개가 모두 이 브랜치를 빌드하려다 실패했다. 2026-12-07 01:58Z 커밋 1716325에서 세 곳 모두 "Deployment has failed"가 떴다.

## 결정

- 워크플로가 브랜치에 올릴 때 `{"git":{"deploymentEnabled":false}}`만 든 vercel.json을 같이 넣는다.
- QA 페이지는 raw.githubusercontent.com에서 server-diff.json만 읽으므로 파일이 하나 늘어도 영향이 없다.

## 작업 내용

- .github/workflows/qa-server-diff.yml: vercel.json 생성과 add, 맨 위 설명 고침

## 확인 방법

- 머지 뒤 워크플로가 다시 돌면 qa-server-diff 브랜치에 vercel.json이 있는지 본다.
- 그 커밋에 Vercel 상태가 아예 붙지 않거나 failure가 없는지 GitHub commit status로 본다.
