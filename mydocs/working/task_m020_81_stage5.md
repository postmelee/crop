# Task #81 Stage 5 — 통합 회귀

[GitHub #81](https://github.com/postmelee/crop/issues/81) · [구현계획서](../plans/task_m020_81_impl.md)

## 단계 목적

기존 선택과 미리보기 흐름을 함께 검증한다.

## 산출물

페이지가 부모 메뉴를 닫거나 제거하면 오버레이 리스너를 해제한다. 재실행 시 이전 복사 알림을 제거해 다음 캡처에서 제외한다.

- `src/content/overlay/crop-overlay.ts`

- [Stage 5.1] `src/content/overlay/full-page-capture.ts`와 `tests/content/overlay/full-page-capture.test.ts`에서 보정 스크롤에도 취소 검사를 적용하고 모의 스크롤 위치를 갱신했다.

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

- 테스트 결과 `Tests  236 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156에서 레이어 5종, 취소·재실행, iframe, 모드별 실패·재시도, HTTP 대체 저장, 모달 외부 종료가 통과했다. 테스트용 Clipboard.write에서 선택 145×115와 전체 756×1200 PNG를 디코딩했다. 권한 변경이 없다.

- [Stage 5.1] #79의 이동 검사를 합친 첫 실행에서 취소 테스트 2건이 모의 위치 불일치로 실패했다. 보정 후 통합 248개가 통과했다. 스냅 문서에서 Esc 후 469 → 0 복귀, #66 모의 iframe 두 PNG의 픽셀 일치, ZIP 13개 파일 검증까지 확인했다.

## 잔여 위험

실제 OS 클립보드는 변경하지 않았다. 브라우저 자체 UI와 동적으로 겹치는 다중 모달은 검증하지 않았다.

## 다음 단계 영향

결과와 한계를 최종 보고서에 반영한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
