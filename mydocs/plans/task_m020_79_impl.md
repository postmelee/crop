# Task #79 구현계획서 — 전체 페이지 캡처 실패와 본문 누락 수정

[수행계획서](task_m020_79.md) · [GitHub Issue #79](https://github.com/postmelee/crop/issues/79) · M020

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 실패 분류 | 재현 문서와 타일 위치·오류 테스트를 마련한다. | 일반 긴 문서와 스냅 문서의 차이를 기록하고 API 실패와 위치 불일치를 구분한다. |
| 2 | 스크롤과 타일 보정 | 스냅·RTL·배율 조건을 반영한다. | 가로·세로 마지막 타일, 스크롤 복원, 예외 경로, 최소 이동 회귀를 검사한다. |
| 3 | 본문 보존 | 고정 요소 중복과 sticky 원본 누락을 구분한다. | 동일한 일반·sticky 제목의 저장 PNG에서 색상과 면적을 대조하고 반복 헤더를 확인한다. |
| 4 | 통합 검증 | 미리보기와 복사·저장을 검증한다. | 긴 문서와 가로 문서에서 출력 크기, 가장자리 픽셀, 복구, 실패 후 재시도를 확인한다. |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | 단계 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 오늘할일 | `mydocs/orders/` | `mydocs/orders/20261222.md` | OK | 세 작업의 상태를 구분한다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_m020_79_impl.md` | OK | 승인된 수행계획에 따른다. |
| 단계 보고 | `mydocs/working/` | `mydocs/working/task_m020_79_stage{N}.md` | OK | 단계별 측정값과 결과를 남긴다. |
| 최종 보고 | `mydocs/report/` | `mydocs/report/task_m020_79_report.md` | OK | 수용 기준과 남은 한계를 남긴다. |

공식 문서와 배포 파일은 변경하지 않는다.

## Stage 1 — 실패 분류

### 산출물

- 수정 대상은 `src/content/overlay/full-page-capture.ts`, `src/content/overlay/crop-overlay.ts`이다.
- 테스트 및 재현 대상은 `tests/content/overlay/full-page-capture.test.ts`, `tests/content/overlay/phase6-regression.test.ts`, `tests/fixtures/phase6_edge_cases.html`이다.
- 신규 보고서는 `mydocs/working/task_m020_79_stage1.md`이다.

### 변경 내용

스냅 간격 80vh와 일반 문서를 재현 조건으로 고정한다. 타일별 기대 위치·실측 위치·캡처 크기와 실패 단계를 구분한다. 브라우저 API 거절과 타일 불일치는 각각 모의 오류로 검사한다. URL과 캡처 데이터는 로그에 넣지 않는다.

### 검증

기준 버전의 469px 이동 요청과 375px 실측 오차를 재현하고 복사 호출 전 실패임을 구분한다.

```bash
npm test -- tests/content/overlay/full-page-capture.test.ts tests/content/overlay/phase6-regression.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #79 Stage 1: 실패 분류
```

## Stage 2 — 스크롤과 타일 보정

### 산출물

- 수정 대상은 `src/content/overlay/full-page-capture.ts`, `src/content/overlay/crop-overlay.ts`이다.
- 테스트 및 재현 대상은 `tests/content/overlay/full-page-capture.test.ts`, `tests/content/overlay/phase6-regression.test.ts`, `tests/shared/stitch-image.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_79_stage2.md`이다.

### 변경 내용

RTL 가로 스크롤의 음수 최솟값과 0 최댓값을 반영한다. 스냅과 부드러운 스크롤을 캡처 중만 비활성화한다. 캡처 직전 실제 범위를 확인하고 어긋날 경우 최대 한 번 다시 맞춘다. 캡처 전후 위치가 바뀌면 잘못된 타일을 합성하지 않는다. API 호출 제한은 실제 오류가 확인될 때만 제한된 대기를 적용한다.

### 검증

시작 x가 −210px인 RTL 문서의 양 끝과 스냅 문서의 마지막 줄이 저장돼야 한다. 예외 시에도 시작 위치와 CSS가 복구돼야 한다.

```bash
npm test -- tests/content/overlay/full-page-capture.test.ts tests/content/overlay/phase6-regression.test.ts tests/shared/stitch-image.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #79 Stage 2: 스크롤과 타일 보정
```

## Stage 3 — 본문 보존

### 산출물

- 수정 대상은 `src/content/overlay/crop-overlay.ts`이다.
- 테스트 및 재현 대상은 `tests/content/overlay/phase6-regression.test.ts`, `tests/content/overlay/full-page-capture.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_79_stage3.md`이다.

### 변경 내용

화면에 들어온 모든 sticky 요소를 일괄 숨기는 조건을 제거한다. 앞선 타일에 원본이 포함됐고 이후 고정되어 반복되는지 위치와 타일 경계로 판별한다. 첫 등장과 타일을 가로지르는 본문은 보존한다. 기존 fixed 처리와 선택 캡처 보존 목록을 분리한다.

### 검증

폭 756px, 높이 60px인 빨간 제목의 45,360픽셀이 정확히 한 번 출력돼야 한다. 크기가 다르면 기준 PNG와 비율을 맞춰 비교한다.

```bash
npm test -- tests/content/overlay/phase6-regression.test.ts tests/content/overlay/full-page-capture.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #79 Stage 3: 본문 보존
```

## Stage 4 — 통합 검증

### 산출물

- 검토 대상은 `src/content/overlay/full-page-capture.ts`이다.
- 회귀 검증은 `tests/content/overlay/full-page-capture.test.ts`, `tests/content/overlay/phase6-regression.test.ts`, `tests/shared/stitch-image.test.ts`, `tests/shared/crop-image.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_79_stage4.md`이다.

### 변경 내용

일반 문서, 스냅, RTL, 고정 헤더와 긴 문서에서 미리보기와 복사·저장 결과를 대조한다. #81이 적용된 조합에서는 중단과 오류 안내도 검증한다. Chrome 149 원 제보 환경을 확보하지 못하면 재현 문서의 결과와 구분해 기록한다.

### 검증

모드 초기화만 일어나는 무응답이 없어야 한다. 각 성공 PNG의 좌우·상하 표식과 시작 스크롤을 확인한다.

```bash
npm run typecheck
npm test
npm run build
rg "debugger|<all_urls>|host_permissions" manifest.json src tests
git diff --check
```

### 커밋

```text
Task #79 Stage 4: 통합 검증
```

## 검증

일반·스냅·RTL 문서에서 결과가 완전하고 시작 위치가 유지돼야 한다. 제보 환경과 재현 환경의 차이 및 미검증 조건은 최종 보고서에 명시한다.

단계별 명령과 Chrome 검증 결과를 확인한 후 보고서를 작성한다. 실패한 검증은 해당 단계에서 원인을 확인하고 수정한 뒤 재실행한다. 실제 환경이 없으면 대체 환경과 검증하지 못한 부분을 명시한다.

## 커밋

단계별 소스·테스트 변경과 보고서를 같은 커밋으로 묶는다. 최종 보고서와 오늘할일은 `Task #79: 최종 보고서 작성과 오늘할일 갱신`으로 커밋한다. PR 준비 전 `git status --short`와 기준 브랜치 대비 차이를 확인한다.

## 단계 의존성

단계 순서는 1 → 2 → 3 → 4이다. 이전 단계의 검증과 보고 승인 후 다음 단계로 진행한다. #81은 취소 신호와 공통 복원을, #79는 타일 계산과 스냅 처리를 담당한다. 두 변경을 합친 뒤 스냅 도중 취소, 오류 안내, #66의 화면 밖 선택을 다시 검사한다.

## 위험과 대응

동적 레이아웃은 측정 중에도 바뀔 수 있다. 재측정의 횟수를 제한하고 안전하게 실패할 수 있도록 한다. #81의 공통 복구 처리와 함께 검증한다.

## 승인 요청 사항

단계 분할, 산출물, 검증 방법과 커밋 단위를 확인하고 Stage 1 진행을 승인해 주십시오. 범위나 문서 위치가 달라지면 변경 전에 계획을 갱신해 승인을 요청한다.

## Stage 4 보완 — Chrome 149 호출 한도

2026년 12월 23일 작업지시자의 기존 PR 수정 요청에 따라 캡처 호출 실패 범위를 보완한다. 첫 스크롤이 5.1초 지연되는 80vh 스냅 문서에서 Chrome의 초당 호출 한도 오류를 확인했다. 기존 단계의 타일 루프와 오버레이에서 이 오류만 한 번 기다려 같은 위치에서 재시도한다. 취소, 위치 변경, 다른 오류는 재시도하지 않는다.

기존 타일 테스트에 지연, 재시도 상한과 복원 검사를 추가한다. Stage 4 검증 명령과 패키지 검사를 실행하고 Chrome 149에서 단축키와 아이콘으로 지연 조건과 일반 조건을 비교한다. 기존 단계 보고서와 최종 보고서, 20261223 오늘할일에 결과를 남긴다.
