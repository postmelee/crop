# Task #81 Stage 1 — 오버레이 표시·입력

[GitHub #81](https://github.com/postmelee/crop/issues/81) · [구현계획서](../plans/task_m020_81_impl.md)

## 단계 목적

레이어, 포커스, 위치와 숨김을 보정한다.

## 산출물

열린 모달·팝오버 안에 수동 팝오버를 띄우고 문서 크기 마스크만 스크롤에 맞춰 이동한다. 호스트 스타일을 격리하고 캡처 중 불투명도를 0으로 설정한다.

- `src/content/overlay/crop-overlay.ts`
- `src/content/overlay/crop-overlay.css`
- `tests/content/overlay/phase6-regression.test.ts`
- `tests/fixtures/phase6_edge_cases.html`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/content/overlay/phase6-regression.test.ts tests/content/overlay/positioning.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  61 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156에서 일반 메뉴, 모달, 팝오버, 전역 CSS, 루트 변형 모두 756×469 PNG를 저장했다. 흰색 픽셀은 RGB 각 107에서 255로 복구됐다. 모달과 팝오버가 열린 상태를 유지했고 500px 스크롤과 모달에서 선택 PNG는 145×115였다.

## 잔여 위험

동시에 여러 팝오버가 열리거나 페이지가 조작 중 메뉴를 교체하는 경우는 별도 확인이 필요하다.

## 다음 단계 영향

캡처 중단과 페이지 복원 경로를 통합한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
