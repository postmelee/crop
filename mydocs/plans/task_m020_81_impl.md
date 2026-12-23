# Task #81 구현계획서 — 모달 위 캡처 메뉴, 선택 영역과 오류 안내 안정화

[수행계획서](task_m020_81.md) · [GitHub Issue #81](https://github.com/postmelee/crop/issues/81) · M020

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 오버레이 표시·입력 | 레이어, 포커스, 위치와 숨김을 보정한다. | 모달·팝오버·absolute·전역 CSS·루트 변형에서 실제 버튼 클릭과 흰 배경 PNG를 비교한다. |
| 2 | 취소와 복원 | 캡처 중단과 페이지 복원 경로를 통합한다. | 첫 스크롤 직후 Esc를 누르고 추가 타일과 저장이 없는지, 초기 위치와 인라인 스타일의 우선순위가 복구되는지 확인한다. |
| 3 | 선택 정확도 | 문서 경계와 iframe 좌표를 보정한다. | 음수 이동, 화면 밖 정상 선택, 0.5배 iframe의 100×80px 요소와 높이 240px 프레임의 잘림을 확인한다. |
| 4 | 실패 안내 | 모드 오류와 재시도, 클립보드 미지원 안내를 연결한다. | 캡처 오류를 유도하고 안내의 실제 표시, 재시도, HTTP에서 저장 가능 여부와 네 언어 메시지를 확인한다. |
| 5 | 통합 회귀 | 기존 선택과 미리보기 흐름을 함께 검증한다. | iframe에 포커스가 있을 때 Esc, 재실행, 복사·저장, 보이는 영역과 전체 페이지 PNG를 확인한다. |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | 단계 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 오늘할일 | `mydocs/orders/` | `mydocs/orders/20261222.md` | OK | 세 작업의 상태를 구분한다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_m020_81_impl.md` | OK | 승인된 수행계획에 따른다. |
| 단계 보고 | `mydocs/working/` | `mydocs/working/task_m020_81_stage{N}.md` | OK | 단계별 측정값과 결과를 남긴다. |
| 최종 보고 | `mydocs/report/` | `mydocs/report/task_m020_81_report.md` | OK | 수용 기준과 남은 한계를 남긴다. |

공식 문서와 배포 파일은 변경하지 않는다.

## Stage 1 — 오버레이 표시·입력

### 산출물

- 수정 대상은 `src/content/overlay/crop-overlay.ts`, `src/content/overlay/crop-overlay.css`, `src/content/overlay/crop-template.ts`, `src/content/overlay/positioning.ts`이다.
- 테스트 및 재현 대상은 `tests/content/overlay/phase6-regression.test.ts`, `tests/content/overlay/positioning.test.ts`, `tests/fixtures/phase6_edge_cases.html`이다.
- 신규 보고서는 `mydocs/working/task_m020_81_stage1.md`이다.

### 변경 내용

모달이 열려 있을 때 입력이 활성화된 영역에 호스트를 두고 수동 팝오버로 최상위 레이어에 표시하는 방안을 먼저 검증한다. 지원되지 않을 때 기존 표시 경로를 유지한다. 좌표 원점은 화면에 고정하고 문서 좌표를 스크롤만큼 보정한다. 페이지 전역 스타일과 캡처 중 숨김을 분리한다. 숨김 전후 기존 모달·팝오버가 닫히지 않는지 확인한다. 실제 클릭과 요소 탐색을 테스트하고 기존 문자열 검사는 변경한 동작 기준으로 갱신한다.

### 검증

일반 메뉴부터 모달까지 버튼이 실제 클릭 대상이어야 하며 스크롤 뒤에도 화면 안에 남아야 한다. 흰색 배경의 비어 있는 위치는 RGB 각 255를 유지한다.

```bash
npm test -- tests/content/overlay/phase6-regression.test.ts tests/content/overlay/positioning.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #81 Stage 1: 오버레이 표시·입력
```

## Stage 2 — 취소와 복원

### 산출물

- 수정 대상은 `src/content/overlay/crop-overlay.ts`, `src/content/overlay/full-page-capture.ts`이다.
- 테스트 및 재현 대상은 `tests/content/overlay/full-page-capture.test.ts`, `tests/content/overlay/phase6-regression.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_81_stage2.md`이다.

### 변경 내용

오버레이 수명에 맞는 취소 신호를 전달하고 각 비동기 경계에서 확인한다. 반복 중단 후 처음 위치로 복귀하는 단일 정리 경로를 유지한다. CSS 속성값과 우선순위를 보관하고 비어 있던 속성은 제거한다. 열기 전 포커스가 아직 유효하면 복원한다.

### 검증

9,000px 문서에서 Esc 이후 복원 스크롤 외 추가 캡처가 없어야 한다. 원래 scroll-behavior와 visibility의 !important가 남아야 한다.

```bash
npm test -- tests/content/overlay/full-page-capture.test.ts tests/content/overlay/phase6-regression.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #81 Stage 2: 취소와 복원
```

## Stage 3 — 선택 정확도

### 산출물

- 수정 대상은 `src/content/overlay/selection-transform.ts`, `src/content/overlay/state-machine.ts`, `src/content/overlay/crop-overlay.ts`, `src/firefox-derived/overlay-helpers.ts`이다.
- 테스트 및 재현 대상은 `tests/content/overlay/selection-transform.test.ts`, `tests/content/overlay/state-machine.test.ts`, `tests/firefox-derived/overlay-helpers.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_81_stage3.md`이다.

### 변경 내용

이동 시 크기를 유지하며 경계로 되돌리고 크기 조정 시 반대쪽 가장자리를 유지한다. 자동 스크롤은 문서 안에서 허용한다. iframe 좌표는 축별 배율과 테두리를 반영해 양방향으로 변환하고 상위 프레임마다 표시 범위로 자른다. 시작 시 호스트에 포커스를 주고 Esc를 확인한다. MPL 헤더를 보존한다.

### 검증

x가 −65px이던 이동은 문서 왼쪽에서 멈추고 저장에 성공해야 한다. 기존 중첩 iframe, 다른 출처 대체 선택과 #66도 유지한다.

```bash
npm test -- tests/content/overlay/selection-transform.test.ts tests/content/overlay/state-machine.test.ts tests/firefox-derived/overlay-helpers.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #81 Stage 3: 선택 정확도
```

## Stage 4 — 실패 안내

### 산출물

- 수정 대상은 `src/content/overlay/crop-overlay.ts`, `src/content/overlay/crop-overlay.css`, `src/content/overlay/crop-template.ts`, `src/shared/clipboard.ts`, `_locales/{en,ko,ja,zh_CN}/messages.json`이다.
- 테스트 및 재현 대상은 `tests/content/overlay/phase6-regression.test.ts`, `tests/shared/clipboard.test.ts`, `tests/shared/i18n.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_81_stage4.md`이다.

### 변경 내용

초기 모드에서 접근 가능한 상태 메시지를 제공한다. 실패한 모드와 재시도 대상을 저장해 전체 페이지 실패가 복사 실패로 표시되지 않도록 한다. 클립보드 쓰기 가능 여부를 확인하고 미지원 시 저장 경로를 유지한다. 영어·한국어·일본어·중국어 간체의 메시지 키와 대체 문구를 검증한다.

### 검증

실패 문구의 표시 영역이 0보다 크고 재시도가 같은 모드를 다시 실행해야 한다. HTTP에서 저장을 선택할 수 있어야 한다.

```bash
npm test -- tests/content/overlay/phase6-regression.test.ts tests/shared/clipboard.test.ts tests/shared/i18n.test.ts
npm run typecheck
npm run build
git diff --check
```

### 커밋

```text
Task #81 Stage 4: 실패 안내
```

## Stage 5 — 통합 회귀

### 산출물

- 검토 대상은 `src/content/overlay/crop-overlay.ts`이다.
- 회귀 검증은 `tests/content/overlay/phase6-regression.test.ts`이다.
- 신규 보고서는 `mydocs/working/task_m020_81_stage5.md`이다.

### 변경 내용

모드 전환, 선택 후 복사·저장, 실패 후 재시도, 연속 실행, Esc 취소를 조합해 시험한다. 페이지 모달·팝오버 상태와 스크롤·스타일, 저장 PNG 픽셀을 기준과 대조한다. 다른 작업과 결합하지 않은 단독 결과와 통합 결과를 구분한다.

### 검증

본문과 iframe의 클릭 대상, 미리보기, PNG 및 복원이 일치해야 한다. 실제 클립보드 쓰기를 대체한 경우 검증 한계로 표시한다.

```bash
npm run typecheck
npm test
npm run build
rg "debugger|<all_urls>|host_permissions" manifest.json src tests
git diff --check
```

### 커밋

```text
Task #81 Stage 5: 통합 회귀
```

## 검증

페이지 UI가 캡처 버튼을 가리지 않고 결과물에 crop UI가 남지 않아야 한다. 취소·실패·성공 후 페이지가 원상 복구되어야 한다.

단계별 명령과 Chrome 검증 결과를 확인한 후 보고서를 작성한다. 실패한 검증은 해당 단계에서 원인을 확인하고 수정한 뒤 재실행한다. 실제 환경이 없으면 대체 환경과 검증하지 못한 부분을 명시한다.

## 커밋

단계별 소스·테스트 변경과 보고서를 같은 커밋으로 묶는다. 최종 보고서와 오늘할일은 `Task #81: 최종 보고서 작성과 오늘할일 갱신`으로 커밋한다. PR 준비 전 `git status --short`와 기준 브랜치 대비 차이를 확인한다.

## 단계 의존성

단계 순서는 1 → 2 → 3 → 4 → 5이다. 이전 단계의 검증과 보고 승인 후 다음 단계로 진행한다. #81은 취소 신호와 공통 복원을, #79는 타일 계산과 스냅 처리를 담당한다. 두 변경을 합친 뒤 스냅 도중 취소, 오류 안내, #66의 화면 밖 선택을 다시 검사한다.

## 위험과 대응

활성 모달에 따라 클릭과 키보드 대상이 달라진다. 레이어 변경 전후의 실제 입력 대상과 페이지 모달 상태를 함께 기록한다. #79와 공유하는 반복문은 취소와 복원을 구분해 통합 검증한다.

## 승인 요청 사항

단계 분할, 산출물, 검증 방법과 커밋 단위를 확인하고 Stage 1 진행을 승인해 주십시오. 범위나 문서 위치가 달라지면 변경 전에 계획을 갱신해 승인을 요청한다.
