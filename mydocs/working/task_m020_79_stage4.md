# Task #79 Stage 4 — 통합 검증

[GitHub #79](https://github.com/postmelee/crop/issues/79) · [구현계획서](../plans/task_m020_79_impl.md)

## 단계 목적

미리보기와 복사·저장을 검증한다.

## 산출물

일반·스냅·RTL 문서와 고정 제목의 미리보기 및 저장 결과를 대조하고 실패 복구와 취소를 검증했다.

- 이번 단계는 통합 검증 결과를 이 보고서에 기록했다.

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm run typecheck
npm test
npm run build
rg "debugger|<all_urls>|host_permissions" manifest.json src tests
git diff --check
```

- 테스트 결과 `Tests  235 passed`. 타입 검사, 빌드, 공백 검사 통과.
- 일반 14,000px 문서를 저장했다. API 실패 후 다시 시도해 복사 직전 756×1200 PNG를 디코딩했다. #81·#80 통합 테스트 248개와 ZIP 검증이 통과했다. 스냅 문서의 Esc 후 스크롤 이력은 469 → 0이었다.

## 잔여 위험

Chrome 149 제보자의 실제 페이지와 기기는 확인하지 못했다. 모드 오류 안내와 취소 신호는 #81에 포함된다.

## 다음 단계 영향

결과와 한계를 최종 보고서에 반영한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
