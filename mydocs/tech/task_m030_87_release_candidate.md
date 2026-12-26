# crop v0.2.0 배포 후보

[이슈 #87](https://github.com/postmelee/crop/issues/87) · 공개판 v0.1.1 · 2026-12-26

## 배포 기준
기존 [스토어 항목](https://chromewebstore.google.com/detail/crop/pdmniipgbjdcpnhbkkppodechbehagki)에 업데이트한다. 현재 페이지의 스크린샷을 선택하고 가려서 복사하거나 저장하는 단일 목적이다. 가리기는 브라우저 안에서 처리한다. 웹사이트 콘텐츠 공개와 기존 네 권한을 유지하고 [개인정보처리방침](https://github.com/postmelee/crop/blob/main/PRIVACY.md)이 새 버전을 설명하는지 확인한다.

## 언어별 추가 문안
기존 언어별 설명의 기능 소개에 아래 문안을 추가한다.

### en

Hide details before you capture
Press H and click a name, photo or other page element. Blur is the default. You can also hide the content, hide the entire element while keeping its space, or cover an area in black or white. Press H again to return to capture.

Blur can leave clues. For sensitive details, cover the entire area with a solid color and check the PNG before sharing.

### ko

캡처 전에 가리기
H를 누르고 이름이나 사진처럼 가릴 요소를 클릭하세요. 기본은 블러입니다. 내용만 숨기거나, 자리만 남기고 요소 전체를 숨기거나, 검정 또는 흰색으로 덮을 수도 있습니다. H를 다시 누르면 캡처로 돌아갑니다.

블러는 원래 내용을 짐작할 단서가 남을 수 있습니다. 민감한 정보는 단색으로 넉넉히 덮고 공유 전에 PNG를 확인하세요.

### ja

撮影前に情報を隠す
H キーを押し、名前や写真など、隠したい要素をクリックします。初期設定はぼかしです。内容だけを隠す、余白を残して要素全体を隠す、黒や白で塗りつぶすこともできます。もう一度 H キーを押すと撮影に戻ります。

ぼかしても元の内容を推測できる場合があります。機密情報は余裕を持って単色で覆い、共有前に PNG を確認してください。

### zh

截图前遮盖信息
按 H 键，点击要遮盖的姓名、照片等网页元素。默认使用模糊效果。你也可以只隐藏内容、隐藏整个元素并保留原来的位置，或用黑色或白色覆盖指定区域。再次按 H 键即可返回截图模式。

模糊处理后仍可能推测出原始内容。请用纯色充分覆盖敏感信息，并在分享前检查 PNG。

## 검증값
- 브라우저 검증 근거는 [#85 Stage 6](../working/task_m020_85_stage6.md)에 있다.
- crop-0.2.0-cws.zip, 549,561바이트, 파일 13개, SHA-256 `8d1d98a579ce16e1469cf47765467b20f62477c36571525f9c385b84ff98e14d`
- 승인한 main 병합 후 같은 방법으로 다시 빌드해 파일과 해시를 비교한다. GitHub Release와 스토어에 같은 패키지를 사용한다.
- 가리기와 안정화 외에 권한 변경이 없다. 등록 화면에서는 편집과 복사·저장 단축키가 기존 단일 목적과 권한 설명에 반영되도록 한다.
- 제출 직전 기존 권한, 개인정보 URL, 심사 정보 및 자동 게시 설정을 확인하고 작업지시자의 승인을 받는다. 문제가 생기면 제출을 보류한다.
