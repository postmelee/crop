# Task #79 Stage 1 — 실패 분류

[GitHub #79](https://github.com/postmelee/crop/issues/79) · [구현계획서](../plans/task_m020_79_impl.md)

## 단계 목적

재현 문서와 타일 위치·오류 테스트를 마련한다.

## 산출물

타일 이탈 오류에 요청·실측 위치와 뷰포트 크기를 추가하고 스냅 재현 조건과 API 거절을 구분했다.

- `src/content/overlay/full-page-capture.ts`
- `tests/content/overlay/full-page-capture.test.ts`
- `tests/fixtures/phase6_edge_cases.html`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/content/overlay/full-page-capture.test.ts tests/content/overlay/phase6-regression.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  58 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156에서 높이 14,000px 일반 페이지는 저장됐다. 80vh 스냅 페이지에서 469px 요청이 375px로 바뀌고 미리보기 생성 전에 실패했다. API 오류 원문이 보존되는 테스트도 통과했다.

## 잔여 위험

동일 증상만으로 Chrome 149 제보 환경의 원인을 확정할 수 없다.

## 다음 단계 영향

스냅·RTL·배율 조건을 반영한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
