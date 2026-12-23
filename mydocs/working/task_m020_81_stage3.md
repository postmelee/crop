# Task #81 Stage 3 — 선택 정확도

[GitHub #81](https://github.com/postmelee/crop/issues/81) · [구현계획서](../plans/task_m020_81_impl.md)

## 단계 목적

문서 경계와 iframe 좌표를 보정한다.

## 산출물

이동과 크기 조정에 서로 다른 문서 경계 처리를 적용했다. iframe의 축별 배율과 테두리를 반영하고 프레임 표시 범위로 자른다.

- `src/content/overlay/crop-overlay.ts`
- `src/content/overlay/selection-transform.ts`
- `src/firefox-derived/overlay-helpers.ts`
- `tests/content/overlay/selection-transform.test.ts`
- `tests/firefox-derived/overlay-helpers.test.ts`

## 본문 변경 정도 / 본문 무손실 여부

확장 권한과 공식 문서는 유지했다.

## 검증 결과

```bash
npm test -- tests/content/overlay/selection-transform.test.ts tests/content/overlay/state-machine.test.ts tests/firefox-derived/overlay-helpers.test.ts
npm run typecheck
npm run build
git diff --check
```

- 테스트 결과 `Tests  72 passed`. 타입 검사, 빌드, 공백 검사 통과.
- Chrome 156에서 왼쪽 이동 결과 x=0과 170×90 저장을 확인했다. 0.5배 iframe에서 100×80, 잘린 iframe에서 200×240 빨간 PNG를 확인했다. iframe 입력창에서 실행 후 Esc로 종료하고 포커스를 복원했다.

## 잔여 위험

회전·기울임이 적용된 iframe은 축별 배율만으로 정확히 대응하지 못한다.

## 다음 단계 영향

모드 오류와 재시도, 클립보드 미지원 안내를 연결한다.

## 승인 요청

작업지시자의 PR 게시까지 일괄 승인에 따라 진행한다.
