# Task #80 Stage 1 — 후보 규칙

[GitHub #80](https://github.com/postmelee/crop/issues/80) · [구현계획서](../plans/task_m020_80_impl.md)

## 단계 목적

기존 테스트에 높이·너비 경계와 부모·자식 사례를 추가한다.

## 산출물

기존 자동 선택 테스트에 너비 경계, 1px 초과, 작은 자식의 탐색 결과를 추가했다.

- `tests/firefox-derived/overlay-helpers.test.ts`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/firefox-derived/overlay-helpers.test.ts tests/content/overlay/phase6-regression.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  66 passed`. 타입 검사, 빌드, 공백 검사 통과.
- 기준 버전에서 너비 1000px와 1001px인 높이 1200px 요소가 모두 제외됐다. 80×20 자식 후보는 유지됐다.

## 잔여 위험

다음 단계에서 너비 1000px의 높이 초과 기대값만 변경한다.

## 다음 단계 영향

긴 요소의 전체 경계를 후보로 허용한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
