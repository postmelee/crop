# Task #80 Stage 2 — 자동 선택 보정

[GitHub #80](https://github.com/postmelee/crop/issues/80) · [구현계획서](../plans/task_m020_80_impl.md)

## 단계 목적

긴 요소의 전체 경계를 후보로 허용한다.

## 산출물

높이만 초과하고 화면 밖까지 이어지는 후보의 전체 경계를 반환한다. 작은 자식과 너비 제한, 빈 문서 배경 제외, MPL 헤더를 유지했다.

- `src/firefox-derived/overlay-helpers.ts`
- `tests/firefox-derived/overlay-helpers.test.ts`
- `tests/content/overlay/phase6-regression.test.ts`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/firefox-derived/overlay-helpers.test.ts tests/content/overlay/phase6-regression.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  70 passed`. 타입 검사, 빌드, 공백 검사 통과.
- 위·아래·양쪽으로 이어진 1000×1200 후보와 1001px 너비 제외를 검증했다. 스크롤 420px에서 화면 좌표 −320~880을 문서 좌표 100~1300으로 변환했다.

## 잔여 위험

문서 자체를 나타내는 HTML과 BODY에는 높이 예외를 적용하지 않는다.

## 다음 단계 영향

선택에서 출력까지 확인한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
