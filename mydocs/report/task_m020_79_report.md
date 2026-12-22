# Task #79 최종 보고서 — 전체 페이지 캡처 실패와 본문 누락 수정

[GitHub #79](https://github.com/postmelee/crop/issues/79) · M020 · 4단계

## 작업 요약

스크롤 목표와 실제 위치가 어긋나면 전체 페이지 미리보기가 열리지 않고, 후속 화면의 sticky 제목도 누락됐습니다. 스냅 해제와 복원, RTL 좌표, 한 번의 재정렬 및 타일 측정 검사를 추가하고 sticky 원본을 보존했습니다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/content/overlay/full-page-capture.ts`<br>`tests/content/overlay/full-page-capture.test.ts`<br>`tests/fixtures/phase6_edge_cases.html` | 타일 이탈 오류에 요청·실측 위치와 뷰포트 크기를 추가하고 스냅 재현 조건과 API 거절을 구분했다. | 실패 분류 |
| `src/content/overlay/full-page-capture.ts`<br>`tests/content/overlay/full-page-capture.test.ts` | 음수 RTL 스크롤 범위를 계산한다. 브라우저 스크롤 스냅을 임시 해제하고 오차를 한 번 보정한다. 캡처 중 위치·크기가 변한 타일은 합성하지 않는다. | 스크롤과 타일 보정 |
| `src/content/overlay/crop-overlay.ts`<br>`src/content/overlay/full-page-capture.ts`<br>`tests/content/overlay/phase6-regression.test.ts` | 문서에 고정되는 sticky 요소는 캡처 중에만 네 방향 위치를 auto로 설정해 원래 자리에서 그린다. 내부 스크롤 컨테이너를 제외하고 fixed 중복 억제를 유지했다. 타일 실측 비교를 별도 함수로 분리했다. | 본문 보존 |
| `mydocs/working/task_m020_79_stage4.md` | 일반·스냅·RTL 문서와 고정 제목의 미리보기 및 저장 결과를 대조하고 실패 복구와 취소를 검증했다. | 통합 검증 |
| `mydocs/orders/20261222.md`, `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | 계획과 검증 결과를 기록했다. | 내부 작업 기록 |

## 문서 위치 검증

공식 문서 변경은 해당 없음. [수행계획서](../plans/task_m020_79.md)에서 정한 내부 경로에 오늘할일, [구현계획서](../plans/task_m020_79_impl.md), 단계별 보고서와 최종 보고서를 두었다.

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 스냅 문서 | 469px 요청이 375px에서 멈춤 | 756×3752 저장 |
| 빨간 sticky 제목 | 0픽셀 | 45,360픽셀 |
| RTL 시작 위치 복원 | −210px에서 0px로 변경 | −210px 유지 |
| 단독 테스트 | 230개 | 235개 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 실패 분류 | OK — Chrome 156에서 높이 14,000px 일반 페이지는 저장됐다. 80vh 스냅 페이지에서 469px 요청이 375px로 바뀌고 미리보기 생성 전에 실패했다. API 오류 원문이 보존되는 테스트도 통과했다. |
| 스크롤과 타일 보정 | OK — Chrome 156에서 스냅 문서 756×3752 PNG의 마지막 줄과 스냅 우선순위를 확인했다. RTL 1512×469 PNG 양 끝은 각각 빨강·파랑으로 기록됐고 시작 x=−210으로 복귀했다. API 호출 한도 오류는 재현하지 못해 추가 대기를 넣지 않았다. |
| 본문 보존 | OK — Chrome 156에서 y=563과 타일 경계를 가로지른 y=439의 빨간 제목은 모두 45,360픽셀이었다. 일반 배치와 같았으며 파란 fixed 표식도 2,500픽셀로 한 번만 남았다. top의 important가 복구됐다. |
| 통합 검증 | OK — 일반 14,000px 문서를 저장했다. API 실패 후 다시 시도해 복사 직전 756×1200 PNG를 디코딩했다. #81·#80 통합 테스트 248개와 ZIP 검증이 통과했다. 스냅 문서의 Esc 후 스크롤 이력은 469 → 0이었다. |
| 권한·배포 파일 | OK — manifest 변경 없음. 별도 빌드와 통합 빌드 모두 ZIP 13개 파일 확인 |
| 세 작업 통합 | OK — 기준 e6d0598에서 세 작업을 합친 뒤 테스트 248개와 Chrome 시나리오 11종 통과. 스냅 취소 시 469 → 0 복귀, 모의 광고 iframe의 두 300×350 PNG 픽셀 일치 |

### 단계별 검증 결과

- [Stage 1 — 실패 분류](../working/task_m020_79_stage1.md)에서 테스트 58개 통과
- [Stage 2 — 스크롤과 타일 보정](../working/task_m020_79_stage2.md)에서 테스트 74개 통과
- [Stage 3 — 본문 보존](../working/task_m020_79_stage3.md)에서 테스트 62개 통과
- [Stage 4 — 통합 검증](../working/task_m020_79_stage4.md)에서 테스트 235개 통과

최종 확인에는 `npm run typecheck`, `npm test`, `npm run build`, `npm run package:cws`, `npm run verify:cws`, `git diff --check`를 사용했다. 통합 검증은 세 작업의 제품 코드와 테스트를 임시로 합친 뒤 실행했고 각 브랜치의 결과와 구분했다.

## 잔여 위험과 후속 작업

### 잔여 위험

Chrome 156에서 같은 증상을 재현한 스냅·RTL 문서를 검증했습니다. 원 제보자의 Chrome 149 환경과 페이지에서 같은 원인이었는지는 확인하지 못했습니다. 오류 안내와 취소 신호는 #81에서 처리합니다. 실제 시스템 클립보드를 변경하지 않고 테스트용 쓰기 함수에 전달된 PNG를 디코딩했습니다.

### 후속 작업 후보

원 제보 기기에서 문제가 계속되면 새로 표시되는 실패 단계와 실측 좌표를 확인한다.

## 작업지시자 승인 요청

PR 게시까지 일괄 승인을 받았다. 병합과 배포는 별도 결정에 따른다.
