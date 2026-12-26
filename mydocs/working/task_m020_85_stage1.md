# Task #85 Stage 1 — 가리기 모델과 픽셀 처리
[이슈 #85](https://github.com/postmelee/crop/issues/85) · [구현계획서](../plans/task_m020_85_impl.md)
## 단계 목적
이력 및 사각형 좌표 변환, 블러와 불투명 색상 처리를 구현한다.
## 산출물
src/shared/redaction.ts, tests/shared/redaction.test.ts
## 본문 변경 정도 / 본문 무손실 여부
기존 캡처 경로는 그대로 두고 불투명 영역을 블러보다 먼저, 그리고 마지막에 덮는다.
## 검증 결과
npm run typecheck, npm test, npm run build, git diff --check 통과. 257개 통과. 배율과 타일 경계, 이력 분기, 미적용 경로를 확인했다.
## 잔여 위험
실제 필터 출력은 통합 단계에서 확인한다.
## 다음 단계 영향
다중 선택과 단축키, 스타일 복원, 타일별 적용과 파일명 보호를 연결한다.
## 승인 요청
작업지시자가 PR까지 일괄 승인했다.
