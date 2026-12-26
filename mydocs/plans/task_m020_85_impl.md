# Task #85 구현계획서
[수행계획서](task_m020_85.md) · [GitHub #85](https://github.com/postmelee/crop/issues/85) · M020

## 단계 개요
모델과 픽셀 처리 → 오버레이 연결 → 통합 검증 순서로 진행한다.

## 문서 위치 확인
기존 루트 README와 PRIVACY.md, mydocs의 plans, working, report, orders 경로가 계획과 일치한다.

## Stage 1 — 가리기 모델과 픽셀 처리
### 산출물
src/shared/redaction.ts, tests/shared/redaction.test.ts, mydocs/working/task_m020_85_stage1.md
### 변경 내용
이력 및 사각형 좌표 변환, 블러와 불투명 색상 처리를 구현한다.
### 검증
npm run typecheck, npm test, npm run build, git diff --check
### 커밋
Task #85 Stage 1: 가리기 모델과 픽셀 처리

## Stage 2 — 편집 UI와 캡처 연동
### 산출물
src/content/overlay, _locales, tests/content, mydocs/working/task_m020_85_stage2.md
### 변경 내용
다중 선택과 단축키, 스타일 복원, 타일별 적용과 파일명 보호를 연결한다.
### 검증
npm run typecheck, npm test, npm run build, git diff --check
### 커밋
Task #85 Stage 2: 편집 UI와 캡처 연동

## Stage 3 — 버전과 통합 검증
### 산출물
manifest.json, package*.json, README 언어별 파일, PRIVACY.md, tests/fixtures, mydocs/working/task_m020_85_stage3.md
### 변경 내용
v0.2.0으로 맞추고 Chrome에서 네 방식의 결과와 복원을 확인한다.
### 검증
npm run typecheck, npm test, npm run build, git diff --check, npm run package:cws, npm run verify:cws
### 커밋
Task #85 Stage 3: 버전과 통합 검증

## Stage 4 — 가리기 화면과 사용 안내 개선
### 산출물
src/content/overlay, _locales, README 언어별 파일, tests, mydocs/working/task_m020_85_stage4.md
### 변경 내용
도구마다 효과 예시와 설명을 붙인다. 현재 도구에 맞는 조작법과 설정, 가린 곳 개수, 캡처로 돌아가는 동작을 구분한다. 좁은 화면과 키보드 접근을 지원하고 기존 캡처 경로를 유지한다.
### 검증
npm run typecheck, npm test, npm run build, npm run package:cws, npm run verify:cws, git diff --check. Chrome에서 스타일 전환, 강도, 선택 개수와 편집 이력, 복귀, 좁은 화면을 점검한다.
### 커밋
Task #85 Stage 4: 가리기 화면과 사용 안내 개선

## Stage 5 — 로컬용 소형 도구 모음
### 산출물
mask-toolbar.ts, crop-overlay.css, 로컬 ZIP과 검증 기록.
### 변경 내용
기존 캡처 전 편집과 단축키를 유지한다. 스타일과 편집 명령을 아이콘으로 표시한다. 설명은 호버와 키보드 포커스 시, 오류는 발생 즉시 표시한다.
### 검증
타입 검사, 테스트, 빌드, ZIP 검사와 Chrome에서 조작·배치·복귀를 확인한다. 중앙 안내와 가림이 겹칠 때의 가독성, 위아래 반복 이동 시 도구 모음 높이와 가장자리 간격을 검사한다.
### 게시 범위
사용자 확인을 위해 로컬에만 두고 PR #86과 원격 브랜치는 변경하지 않는다.

## Stage 6 — 미리보기 보호
### 산출물
미리보기 템플릿과 스타일, 이벤트 처리, 회귀 검사와 검증 기록.
### 변경 내용
표시할 이미지와 타일만 닫힌 Shadow DOM으로 분리하고 호스트에 결과를 보관하지 않는다. 페이지가 생성한 합성 입력으로 복사와 저장을 실행하지 않게 한다. 종료 시 표시 데이터를 정리한다.
Chrome 149 검증 중 실제 PNG 크기와 에뮬레이션 화면 크기가 달라 가림이 어긋났다. 배율·화면 좌표와 PNG가 일치하지 않으면 픽셀 가림 결과를 내보내지 않고 자연 창 크기에서도 재검증한다.
### 검증
기존 UI와 재실행, 페이지에서 이미지 접근 차단, 실제 복사·저장, Chrome 149와 최신 브라우저, 타입·테스트·빌드·ZIP을 확인한다.
### 게시 범위
사용자 승인에 따라 5단계와 함께 PR #86에 갱신한다.

## 검증
가림 전후의 픽셀, 배치와 기존 동작을 비교한다. 권한과 외부 통신은 유지한다.
## 커밋
단계별 보고서와 해당 변경을 묶는다.
## 단계 의존성
각 단계를 검증한 뒤 다음 단계로 진행한다.
## 위험과 대응
편집 표시가 저장되지 않도록 가림 처리와 도구 표시를 분리한다. DOM이 없는 사각형에는 블러와 단색을 지원한다.
## 승인 요청 사항
PR까지 일괄 승인 범위에 속한다.
