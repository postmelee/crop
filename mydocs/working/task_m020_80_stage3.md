# Task #80 Stage 3 — 캡처 연결 검증

[GitHub #80](https://github.com/postmelee/crop/issues/80) · [구현계획서](../plans/task_m020_80_impl.md)

## 단계 목적

선택에서 출력까지 확인한다.

## 산출물

기존 화면 임계값과 드래그 동작을 유지하면서 긴 요소 자동 선택부터 PNG 출력까지 확인했다.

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

- 테스트 결과 `Tests  237 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156에서 420px 스크롤 후 130×70 자식과 300×1200 부모를 각각 선택했다. 저장 이미지의 첫 줄은 빨강, 마지막 줄은 파랑이었으며 테스트용 복사 함수가 받은 PNG도 300×1200이었다. 스크롤이 복구됐고 너비 1001px는 제외됐다. 수동 드래그 145×115 저장과 통합 테스트 248개가 통과했다.

## 잔여 위험

시스템 클립보드 대신 Clipboard.write에 전달된 PNG를 검증했다.

## 다음 단계 영향

결과와 한계를 최종 보고서에 반영한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
