# tsbuildinfo 저장소에서 빼기

## 상태

채택

## 맥락

#565를 올릴 때 `npx tsc -b`가 만든 빌드 캐시 tsconfig.tsbuildinfo가 같이 커밋됐다.
코드가 아니고 사람마다 내용이 달라 저장소에 있으면 안 된다.

## 결정

- 파일을 저장소에서 빼고 .gitignore에 넣는다.

## 작업 내용

- tsconfig.tsbuildinfo 삭제(git rm --cached)
- .gitignore에 tsconfig.tsbuildinfo 추가

## 확인 방법

- `git ls-files tsconfig.tsbuildinfo` 결과가 비어 있다.
- `npx tsc -b` 뒤 `git status`에 이 파일이 나오지 않는다.
