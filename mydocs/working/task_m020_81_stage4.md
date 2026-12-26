# Task #81 Stage 4 — 실패 안내

[GitHub #81](https://github.com/postmelee/crop/issues/81) · [구현계획서](../plans/task_m020_81_impl.md)

## 단계 목적

모드 오류와 재시도, 클립보드 미지원 안내를 연결한다.

## 산출물

복사 이전의 캡처 실패를 분리하고 모드별 재시도와 클립보드 미지원 시 저장 안내를 네 언어로 추가했다.

- `src/content/overlay/crop-overlay.ts`
- `src/content/overlay/crop-overlay.css`
- `src/content/overlay/crop-template.ts`
- `tests/content/overlay/phase6-regression.test.ts`
- `_locales/en/messages.json`
- `_locales/ko/messages.json`
- `_locales/ja/messages.json`
- `_locales/zh_CN/messages.json`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/content/overlay/phase6-regression.test.ts tests/shared/clipboard.test.ts tests/shared/i18n.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  47 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156에서 API 실패를 한 번씩 주입했다. 보이는 영역과 전체 페이지 모두 약 319×53px 안내와 재시도가 표시됐고 각 모드에서 정상 저장했다. HTTP에서 복사 제한 문구를 확인하고 저장했다.

## 잔여 위험

클립보드 권한 거절은 지원 여부와 구분해 기존 복사 실패 안내로 처리한다.

## 다음 단계 영향

기존 선택과 미리보기 흐름을 함께 검증한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
