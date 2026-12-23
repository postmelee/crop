# Task #79 Stage 3 — 본문 보존

[GitHub #79](https://github.com/postmelee/crop/issues/79) · [구현계획서](../plans/task_m020_79_impl.md)

## 단계 목적

고정 요소 중복과 sticky 원본 누락을 구분한다.

## 산출물

문서에 고정되는 sticky 요소는 캡처 중에만 네 방향 위치를 auto로 설정해 원래 자리에서 그린다. 내부 스크롤 컨테이너를 제외하고 fixed 중복 억제를 유지했다. 타일 실측 비교를 별도 함수로 분리했다.

- `src/content/overlay/crop-overlay.ts`
- `src/content/overlay/full-page-capture.ts`
- `tests/content/overlay/phase6-regression.test.ts`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/content/overlay/phase6-regression.test.ts tests/content/overlay/full-page-capture.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  62 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156에서 y=563과 타일 경계를 가로지른 y=439의 빨간 제목은 모두 45,360픽셀이었다. 일반 배치와 같았으며 파란 fixed 표식도 2,500픽셀로 한 번만 남았다. top의 important가 복구됐다.

## 잔여 위험

캡처 도중 새로 추가된 sticky 요소는 시작 시점에 찾을 수 없다.

## 다음 단계 영향

미리보기와 복사·저장을 검증한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
