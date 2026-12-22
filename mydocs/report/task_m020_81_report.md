# Task #81 최종 보고서 — 모달 위 캡처 메뉴, 선택 영역과 오류 안내 안정화

[GitHub #81](https://github.com/postmelee/crop/issues/81) · M020 · 5단계

## 작업 요약

페이지 모달과 전역 스타일이 캡처 메뉴와 이미지에 간섭했고, 취소 후에도 스크롤이 이어졌습니다. 메뉴를 최상위 레이어에 배치하고 캡처 숨김, 취소·복원, 선택 좌표와 네 언어의 실패 안내를 보정했습니다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/content/overlay/crop-overlay.ts`<br>`src/content/overlay/crop-overlay.css`<br>`tests/content/overlay/phase6-regression.test.ts`<br>`tests/fixtures/phase6_edge_cases.html` | 열린 모달·팝오버 안에 수동 팝오버를 띄우고 문서 크기 마스크만 스크롤에 맞춰 이동한다. 호스트 스타일을 격리하고 캡처 중 불투명도를 0으로 설정한다. | 오버레이 표시·입력 |
| `src/content/overlay/crop-overlay.ts`<br>`src/content/overlay/full-page-capture.ts`<br>`tests/content/overlay/full-page-capture.test.ts` | 타일 반복과 캡처 전후에 취소 신호를 검사한다. 종료 시 포커스를 복원하고 변경한 스타일의 값과 우선순위를 되돌린다. | 취소와 복원 |
| `src/content/overlay/crop-overlay.ts`<br>`src/content/overlay/selection-transform.ts`<br>`src/firefox-derived/overlay-helpers.ts`<br>`tests/content/overlay/selection-transform.test.ts`<br>`tests/firefox-derived/overlay-helpers.test.ts` | 이동과 크기 조정에 서로 다른 문서 경계 처리를 적용했다. iframe의 축별 배율과 테두리를 반영하고 프레임 표시 범위로 자른다. | 선택 정확도 |
| `src/content/overlay/crop-overlay.ts`<br>`src/content/overlay/crop-overlay.css`<br>`src/content/overlay/crop-template.ts`<br>`tests/content/overlay/phase6-regression.test.ts`<br>`_locales/en/messages.json`<br>`_locales/ko/messages.json`<br>`_locales/ja/messages.json`<br>`_locales/zh_CN/messages.json` | 복사 이전의 캡처 실패를 분리하고 모드별 재시도와 클립보드 미지원 시 저장 안내를 네 언어로 추가했다. | 실패 안내 |
| `src/content/overlay/crop-overlay.ts` | 페이지가 부모 메뉴를 닫거나 제거하면 오버레이 리스너를 해제한다. 재실행 시 이전 복사 알림을 제거해 다음 캡처에서 제외한다. | 통합 회귀 |
| `mydocs/orders/20261222.md`, `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | 계획과 검증 결과를 기록했다. | 내부 작업 기록 |

## 문서 위치 검증

공식 문서 변경은 해당 없음. [수행계획서](../plans/task_m020_81.md)에서 정한 내부 경로에 오늘할일, [구현계획서](../plans/task_m020_81_impl.md), 단계별 보고서와 최종 보고서를 두었다.

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 흰색 배경 RGB | 107, 107, 107 | 255, 255, 255 |
| 선택 왼쪽 경계 | −65px, 저장 실패 | 0px, 170×90 저장 |
| 0.5배 iframe | 200×160 | 100×80 |
| 모드 오류 표시 폭 | 0px | 약 319px |
| 단독 테스트 | 230개 | 236개 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 오버레이 표시·입력 | OK — Chrome 156에서 일반 메뉴, 모달, 팝오버, 전역 CSS, 루트 변형 모두 756×469 PNG를 저장했다. 흰색 픽셀은 RGB 각 107에서 255로 복구됐다. 모달과 팝오버가 열린 상태를 유지했고 500px 스크롤과 모달에서 선택 PNG는 145×115였다. |
| 취소와 복원 | OK — Chrome 156의 높이 9,000px 문서에서 첫 스크롤 후 Esc 입력 시 이동은 469 → 0으로 끝났다. scroll-behavior와 visibility 모두 important 상태로 복구됐고 재실행에 성공했다. |
| 선택 정확도 | OK — Chrome 156에서 왼쪽 이동 결과 x=0과 170×90 저장을 확인했다. 0.5배 iframe에서 100×80, 잘린 iframe에서 200×240 빨간 PNG를 확인했다. iframe 입력창에서 실행 후 Esc로 종료하고 포커스를 복원했다. |
| 실패 안내 | OK — Chrome 156에서 API 실패를 한 번씩 주입했다. 보이는 영역과 전체 페이지 모두 약 319×53px 안내와 재시도가 표시됐고 각 모드에서 정상 저장했다. HTTP에서 복사 제한 문구를 확인하고 저장했다. |
| 통합 회귀 | OK — Chrome 156에서 레이어 5종, 취소·재실행, iframe, 모드별 실패·재시도, HTTP 대체 저장, 모달 외부 종료가 통과했다. 테스트용 Clipboard.write에서 선택 145×115와 전체 756×1200 PNG를 디코딩했다. 권한 변경이 없다. |
| 권한·배포 파일 | OK — manifest 변경 없음. 별도 빌드와 통합 빌드 모두 ZIP 13개 파일 확인 |
| 세 작업 통합 | OK — 기준 e6d0598에서 세 작업을 합친 뒤 테스트 248개와 Chrome 시나리오 11종 통과. 스냅 취소 시 469 → 0 복귀, 모의 광고 iframe의 두 300×350 PNG 픽셀 일치 |

### 단계별 검증 결과

- [Stage 1 — 오버레이 표시·입력](../working/task_m020_81_stage1.md)에서 테스트 61개 통과
- [Stage 2 — 취소와 복원](../working/task_m020_81_stage2.md)에서 테스트 60개 통과
- [Stage 3 — 선택 정확도](../working/task_m020_81_stage3.md)에서 테스트 72개 통과
- [Stage 4 — 실패 안내](../working/task_m020_81_stage4.md)에서 테스트 47개 통과
- [Stage 5 — 통합 회귀](../working/task_m020_81_stage5.md)에서 테스트 236개 통과

최종 확인에는 `npm run typecheck`, `npm test`, `npm run build`, `npm run package:cws`, `npm run verify:cws`, `git diff --check`를 사용했다. 통합 검증은 세 작업의 제품 코드와 테스트를 임시로 합친 뒤 실행했고 각 브랜치의 결과와 구분했다.

## 잔여 위험과 후속 작업

### 잔여 위험

Chrome 156의 로컬 재현 문서에서 검증했습니다. 중첩된 여러 모달의 동시 전환과 회전·기울임이 있는 iframe은 검증하지 않았습니다. 실제 시스템 클립보드를 변경하지 않고 테스트용 쓰기 함수에 전달된 PNG를 디코딩했습니다.

### 후속 작업 후보

추가 재현 조건이 확인되면 해당 조건을 회귀 검증에 추가한다.

## 작업지시자 승인 요청

PR 게시까지 일괄 승인을 받았다. 병합과 배포는 별도 결정에 따른다.
