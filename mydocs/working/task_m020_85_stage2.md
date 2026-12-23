# Task #85 Stage 2 — 편집 UI와 캡처 연동
[이슈 #85](https://github.com/postmelee/crop/issues/85) · [구현계획서](../plans/task_m020_85_impl.md)
## 단계 목적
다중 선택과 단축키, 스타일 복원, 타일별 적용과 파일명 보호를 연결한다.
## 산출물
src/content/overlay, _locales, tests/content
## 본문 변경 정도 / 본문 무손실 여부
선택 영역과 별도로 세션 이력을 유지한다. CSS 효과는 닫을 때 복원하고 각 화면을 처리한 뒤 합성과 미리보기에 전달한다. 제목 대신 시각 기반 파일명을 쓴다.
## 검증 결과
npm run typecheck, npm test, npm run build, git diff --check 통과. 261개 통과. 첫 테스트에서 Node 환경의 window 참조 오류를 발견해 좌표를 전역 scrollX와 scrollY로 통일했다. RTL, 대상 유실, 이동, 호출 한도 전달을 검사했다.
## 잔여 위험
실제 브라우저 동작과 복원은 3단계에서 검증한다.
## 다음 단계 영향
v0.2.0으로 맞추고 Chrome에서 네 방식의 결과와 복원을 확인한다.
## 승인 요청
작업지시자가 PR까지 일괄 승인했다.
