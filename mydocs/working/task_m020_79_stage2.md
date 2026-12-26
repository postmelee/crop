# Task #79 Stage 2 — 스크롤과 타일 보정

[GitHub #79](https://github.com/postmelee/crop/issues/79) · [구현계획서](../plans/task_m020_79_impl.md)

## 단계 목적

스냅·RTL·배율 조건을 반영한다.

## 산출물

음수 RTL 스크롤 범위를 계산한다. 브라우저 스크롤 스냅을 임시 해제하고 오차를 한 번 보정한다. 캡처 중 위치·크기가 변한 타일은 합성하지 않는다.

- `src/content/overlay/full-page-capture.ts`
- `tests/content/overlay/full-page-capture.test.ts`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/content/overlay/full-page-capture.test.ts tests/content/overlay/phase6-regression.test.ts tests/shared/stitch-image.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  74 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156에서 스냅 문서 756×3752 PNG의 마지막 줄과 스냅 우선순위를 확인했다. RTL 1512×469 PNG 양 끝은 각각 빨강·파랑으로 기록됐고 시작 x=−210으로 복귀했다. API 호출 한도 오류는 재현하지 못해 추가 대기를 넣지 않았다.

## 잔여 위험

계속 움직이는 페이지는 한 번의 정렬로 수렴하지 않을 수 있다.

## 다음 단계 영향

고정 요소 중복과 sticky 원본 누락을 구분한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
