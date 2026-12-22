# Task #80 구현계획서 — 화면 위아래로 이어지는 긴 요소 자동 선택

[수행계획서](task_m020_80.md) · [GitHub Issue #80](https://github.com/postmelee/crop/issues/80) · M020

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 후보 규칙 | 기존 테스트에 높이·너비 경계와 부모·자식 사례를 추가한다. | 기준 버전의 제외 동작과 기존 작은 후보 선택을 기록한다. |
| 2 | 자동 선택 보정 | 긴 요소의 전체 경계를 후보로 허용한다. | 위·아래·양쪽으로 긴 요소, 임계값과 그 직후, 작은 자식, 넓은 래퍼의 결과를 비교한다. |
| 3 | 캡처 연결 검증 | 선택에서 출력까지 확인한다. | 스크롤한 문서에서 요소 전체 크기와 첫 줄·마지막 줄의 색상, 복사·저장과 원위치 복귀를 검사한다. |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | 단계 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 오늘할일 | `mydocs/orders/` | `mydocs/orders/20261222.md` | OK | 세 작업의 상태를 구분한다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_m020_80_impl.md` | OK | 승인된 수행계획에 따른다. |
| 단계 보고 | `mydocs/working/` | `mydocs/working/task_m020_80_stage{N}.md` | OK | 단계별 측정값과 결과를 남긴다. |
| 최종 보고 | `mydocs/report/` | `mydocs/report/task_m020_80_report.md` | OK | 수용 기준과 남은 한계를 남긴다. |

공식 문서와 배포 파일은 변경하지 않는다.

## Stage 1 — 후보 규칙

### 산출물

- 검토 대상은 `src/firefox-derived/overlay-helpers.ts`이다.
- 테스트 및 재현 대상은 `tests/firefox-derived/overlay-helpers.test.ts`, `tests/content/overlay/phase6-regression.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_80_stage1.md`이다.

### 변경 내용

기존 테스트에서 너비가 임계값과 같거나 1px 큰 사례, 긴 부모 안의 작은 유효 자식, 위·아래로 벗어난 후보의 현재 결과를 고정한다. 현재 동작을 기록하는 테스트와 변경 뒤에도 유지할 회귀 테스트를 구분한다.

### 검증

너비 초과는 계속 제외되고 긴 요소만 높이로 탈락하는 기준 결과가 확인돼야 한다.

```bash
npm test -- tests/firefox-derived/overlay-helpers.test.ts tests/content/overlay/phase6-regression.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #80 Stage 1: 후보 규칙
```

## Stage 2 — 자동 선택 보정

### 산출물

- 수정 대상은 `src/firefox-derived/overlay-helpers.ts`이다.
- 테스트 및 재현 대상은 `tests/firefox-derived/overlay-helpers.test.ts`, `tests/content/overlay/phase6-regression.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_80_stage2.md`이다.

### 변경 내용

getBestRectForElement에서 너비를 먼저 검사한다. 높이만 초과해 화면 밖으로 이어지는 경우 이전 유효 후보가 없을 때 전체 경계를 사용한다. 기존 article 조상 및 형제 확장 검사에 무조건 같은 예외를 적용하지 않는다. Stage 1의 높이 기대값을 수정하고 MPL 헤더를 유지한다.

### 검증

페이지 좌표에서 위·아래로 이어진 요소 높이가 원본과 일치하며 더 작은 유효 후보가 긴 부모로 대체되지 않아야 한다.

```bash
npm test -- tests/firefox-derived/overlay-helpers.test.ts tests/content/overlay/phase6-regression.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #80 Stage 2: 자동 선택 보정
```

## Stage 3 — 캡처 연결 검증

### 산출물

- 검토 대상은 `src/content/overlay/crop-overlay.ts`이다.
- 회귀 검증은 `tests/firefox-derived/overlay-helpers.test.ts`, `tests/content/overlay/phase6-regression.test.ts`, `tests/content/overlay/full-page-capture.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_80_stage3.md`이다.

### 변경 내용

기존 임계값 전달을 읽기 검증한다. 임시 재현 페이지의 긴 요소에 상하 색상 표식을 두고 중간까지 스크롤한 뒤 hover, 클릭, 복사·저장을 검사한다. 저장 크기와 표식, 원위치 복귀를 확인한다. 제품 코드 추가 변경 없이 검증 결과를 보고한다.

### 검증

전체 요소의 첫 줄과 마지막 줄이 모두 포함돼야 한다. 너비 초과 요소, 작은 카드, 기존 수동 드래그 결과는 유지한다.

```bash
npm run typecheck
npm test
npm run build
rg "debugger|<all_urls>|host_permissions" manifest.json src tests
git diff --check
```

### 커밋

```text
Task #80 Stage 3: 캡처 연결 검증
```

## 검증

허용 너비의 긴 요소는 실제 전체 크기로 출력되고 작은 후보와 너비 초과 제외 동작은 유지돼야 한다. 복사와 저장 결과를 각각 기록한다.

단계별 명령과 Chrome 검증 결과를 확인한 후 보고서를 작성한다. 실패한 검증은 해당 단계에서 원인을 확인하고 수정한 뒤 재실행한다. 실제 환경이 없으면 대체 환경과 검증하지 못한 부분을 명시한다.

## 커밋

단계별 소스·테스트 변경과 보고서를 같은 커밋으로 묶는다. 최종 보고서와 오늘할일은 `Task #80: 최종 보고서 작성과 오늘할일 갱신`으로 커밋한다. PR 준비 전 `git status --short`와 기준 브랜치 대비 차이를 확인한다.

## 단계 의존성

단계 순서는 1 → 2 → 3이다. 이전 단계의 검증과 보고 승인 후 다음 단계로 진행한다. #81의 iframe 투영과 자동 선택 후보 변경을 구분하고 #79의 전체 페이지 처리와 독립적으로 검증한다.

## 위험과 대응

페이지 전체를 감싼 컨테이너로 선택이 확장될 수 있다. 작은 후보 우선과 넓은 래퍼 제외 회귀를 확인하고 #81의 iframe 투영 변경과 함께 검증한다.

## 승인 요청 사항

단계 분할, 산출물, 검증 방법과 커밋 단위를 확인하고 Stage 1 진행을 승인해 주십시오. 범위나 문서 위치가 달라지면 변경 전에 계획을 갱신해 승인을 요청한다.
