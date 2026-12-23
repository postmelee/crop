# Task #81 Stage 2 — 취소와 복원

[GitHub #81](https://github.com/postmelee/crop/issues/81) · [구현계획서](../plans/task_m020_81_impl.md)

## 단계 목적

캡처 중단과 페이지 복원 경로를 통합한다.

## 산출물

타일 반복과 캡처 전후에 취소 신호를 검사한다. 종료 시 포커스를 복원하고 변경한 스타일의 값과 우선순위를 되돌린다.

- `src/content/overlay/crop-overlay.ts`
- `src/content/overlay/full-page-capture.ts`
- `tests/content/overlay/full-page-capture.test.ts`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/content/overlay/full-page-capture.test.ts tests/content/overlay/phase6-regression.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  60 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156의 높이 9,000px 문서에서 첫 스크롤 후 Esc 입력 시 이동은 469 → 0으로 끝났다. scroll-behavior와 visibility 모두 important 상태로 복구됐고 재실행에 성공했다.

## 잔여 위험

이미 브라우저에 전달한 한 번의 캡처나 다운로드는 중간에 취소할 수 없다.

## 다음 단계 영향

문서 경계와 iframe 좌표를 보정한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
