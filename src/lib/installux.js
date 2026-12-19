/* =========================================================================
   InstallUX — PWA 설치 안내를 모든 앱에서 똑같이 동작하게 만드는 공용 모듈
   · beforeinstallprompt 를 직접 잡아 두고, 버튼을 누르면 네이티브 설치창을 띄운다.
   · 사용자가 '설치'를 수락하면 즉시 "📲 앱을 설치 중입니다..." 스피너를 띄우고,
     appinstalled 가 오면 "✅ 설치 완료!" 로 바꾼다.
   · 프롬프트가 없는 환경(카톡·네이버·인스타 인앱, 삼성인터넷, iOS Safari, PC)과
     이미 설치된 환경에서도 절대 무반응이 되지 않고, 그 브라우저에 맞는 안내를 즉시 띄운다.
   의존성 없음 · ES5 · window.InstallUX 로 노출.
   ========================================================================= */
(function () {
  if (typeof window === 'undefined' || window.InstallUX) return;

  /* ---------------- 문구 ---------------- */
  var STR = {
    ko: {
      title: '앱 설치',
      installing: '📲 앱을 설치 중입니다...',
      installingBody: '5~10초 후 폰 홈 화면에 아이콘이 생성됩니다.\n잠시만 기다려 주세요.',
      installingHint: '아직 아이콘이 안 보이나요? 홈 화면으로 나가서 위에서 아래로 한 번 당겨 새로고침한 뒤 다시 확인해 보세요.',
      done: '✅ 설치 완료!',
      doneBody: '홈 화면에서 앱을 열어보세요.\n주소창 없이 전체 화면으로 열립니다.',
      already: '✅ 이미 앱으로 설치되어 있어요',
      alreadyBody: '홈 화면의 아이콘으로 열면 주소창 없는 앱 화면으로 실행됩니다.',
      guideTitle: '앱 설치하는 방법',
      dismissed: '설치를 취소하셨어요. 직접 추가하려면 이렇게 하세요.',
      close: '닫기',
      ok: '확인',
      copy: '링크 복사',
      copied: '복사했어요 ✅',
      openChrome: '크롬으로 열기',
      openBrowser: 'Safari로 열기',
      note: {
        kakao: '지금 카카오톡 안에서 보고 계세요. 카카오톡 안에서는 앱 설치가 막혀 있어요.',
        naver: '지금 네이버 앱 안에서 보고 계세요. 앱 안 브라우저에서는 설치가 막혀 있어요.',
        instagram: '지금 인스타그램 안에서 보고 계세요. 앱 안 브라우저에서는 설치가 막혀 있어요.',
        facebook: '지금 페이스북·메신저 안에서 보고 계세요. 앱 안 브라우저에서는 설치가 막혀 있어요.',
        line: '지금 라인 안에서 보고 계세요. 앱 안 브라우저에서는 설치가 막혀 있어요.',
        daum: '지금 다음 앱 안에서 보고 계세요. 앱 안 브라우저에서는 설치가 막혀 있어요.',
        inapp: '지금 다른 앱 안의 브라우저에서 보고 계세요. 앱 안 브라우저에서는 설치가 막혀 있어요.',
        ios_inapp: '지금 아이폰 앱 안 브라우저에서 보고 계세요. Safari로 열어야 설치할 수 있어요.',
        ios: '아이폰은 Safari 공유 버튼으로 홈 화면에 추가합니다.',
        samsung: '삼성 인터넷 메뉴에서 홈 화면에 추가할 수 있어요.',
        android: '크롬 메뉴에서 앱을 설치할 수 있어요.',
        android_other: '지금 쓰시는 브라우저 메뉴에서 홈 화면에 추가할 수 있어요.',
        desktop: 'PC 브라우저 주소창의 설치 아이콘으로 설치할 수 있어요.'
      },
      steps: {
        kakao: ['오른쪽 위(또는 아래)에 있는 ⋮(점 세 개) 또는 ⋯ 버튼을 누르세요.', '“다른 브라우저로 열기”를 누르고 크롬을 고르세요.', '크롬이 열리면 “앱 다운로드”를 다시 누르면 설치됩니다.'],
        naver: ['오른쪽 위 ⋮ 를 누르세요.', '“다른 브라우저로 열기”를 누르세요.', '크롬이 열리면 “앱 다운로드”를 다시 누르세요.'],
        instagram: ['오른쪽 위 ⋯ 를 누르세요.', '“브라우저에서 열기”를 누르세요.', '브라우저가 열리면 “앱 다운로드”를 다시 누르세요.'],
        facebook: ['오른쪽 위 ⋯ 를 누르세요.', '“브라우저에서 열기”를 누르세요.', '브라우저가 열리면 “앱 다운로드”를 다시 누르세요.'],
        line: ['오른쪽 위 ⋯ 를 누르세요.', '“ブラウザで開く / 브라우저에서 열기”를 누르세요.', '브라우저가 열리면 “앱 다운로드”를 다시 누르세요.'],
        daum: ['오른쪽 위 ⋮ 또는 ⋯ 를 누르세요.', '“브라우저로 열기”를 누르세요.', '브라우저가 열리면 “앱 다운로드”를 다시 누르세요.'],
        inapp: ['오른쪽 위 ⋮ 또는 ⋯ 를 누르세요.', '“브라우저에서 열기”를 누르세요.', '브라우저가 열리면 “앱 다운로드”를 다시 누르세요.'],
        ios_inapp: ['오른쪽 위 ⋯ 를 누르세요.', '“Safari로 열기”를 누르세요.', 'Safari 공유 버튼(⬆️) → “홈 화면에 추가” → “추가”.'],
        ios: ['Safari 아래쪽 공유 버튼(⬆️ 네모)을 누르세요.', '아래로 내려 “홈 화면에 추가”를 누르세요.', '오른쪽 위 “추가”를 누르면 홈 화면에 앱 아이콘이 생깁니다.'],
        samsung: ['삼성 인터넷 오른쪽 아래(또는 위)의 ≡ 메뉴를 누르세요.', '“홈 화면에 추가”를 누르세요.', '“추가”를 누르면 홈 화면에 앱 아이콘이 생깁니다.'],
        android: ['크롬 오른쪽 위 ⋮ 를 누르세요.', '“앱 설치” 또는 “홈 화면에 추가”를 누르세요.', '“설치”를 누르면 홈 화면에 앱 아이콘이 생깁니다.'],
        android_other: ['브라우저 메뉴(⋮ 또는 ≡)를 여세요.', '“홈 화면에 추가”를 고르세요.', '“추가”를 누르면 홈 화면에 앱 아이콘이 생깁니다.'],
        desktop: ['주소창 오른쪽의 설치 아이콘(모니터↓)을 누르세요.', '없으면 ⋮ 메뉴 → “앱 설치”.', '“설치”를 누르면 앱처럼 열립니다.']
      }
    },
    en: {
      title: 'Install app',
      installing: '📲 Installing the app...',
      installingBody: 'The icon appears on your home screen in 5–10 seconds.\nPlease wait a moment.',
      installingHint: 'No icon yet? Go to your home screen and pull down once to refresh, then check again.',
      done: '✅ Installed!',
      doneBody: 'Open it from your home screen.\nIt runs full screen with no address bar.',
      already: '✅ Already installed',
      alreadyBody: 'Open it from the icon on your home screen to run it without the address bar.',
      guideTitle: 'How to install',
      dismissed: 'Install was cancelled. To add it yourself:',
      close: 'Close',
      ok: 'OK',
      copy: 'Copy link',
      copied: 'Copied ✅',
      openChrome: 'Open in Chrome',
      openBrowser: 'Open in Safari',
      note: {
        kakao: 'You are inside KakaoTalk. Installation is blocked in the in-app browser.',
        naver: 'You are inside the NAVER app. Installation is blocked in the in-app browser.',
        instagram: 'You are inside Instagram. Installation is blocked in the in-app browser.',
        facebook: 'You are inside Facebook or Messenger. Installation is blocked in the in-app browser.',
        line: 'You are inside LINE. Installation is blocked in the in-app browser.',
        daum: 'You are inside the Daum app. Installation is blocked in the in-app browser.',
        inapp: 'You are inside another app’s browser. Installation is blocked there.',
        ios_inapp: 'You are inside an iPhone app’s browser. Open it in Safari to install.',
        ios: 'On iPhone, use the Safari Share button to add it to your home screen.',
        samsung: 'In Samsung Internet, add it from the menu.',
        android: 'In Chrome, install it from the menu.',
        android_other: 'In your browser’s menu, choose Add to Home screen.',
        desktop: 'On a PC, use the install icon in the address bar.'
      },
      steps: {
        kakao: ['Tap ⋮ or ⋯ at the top right (or bottom).', 'Choose “Open in another browser” → Chrome.', 'In Chrome, tap “Install app” again to install.'],
        naver: ['Tap ⋮ at the top right.', 'Choose “Open in another browser”.', 'In Chrome, tap “Install app” again.'],
        instagram: ['Tap ⋯ at the top right.', 'Choose “Open in browser”.', 'In the browser, tap “Install app” again.'],
        facebook: ['Tap ⋯ at the top right.', 'Choose “Open in browser”.', 'In the browser, tap “Install app” again.'],
        line: ['Tap ⋯ at the top right.', 'Choose “Open in browser”.', 'In the browser, tap “Install app” again.'],
        daum: ['Tap ⋮ or ⋯ at the top right.', 'Choose “Open in browser”.', 'In the browser, tap “Install app” again.'],
        inapp: ['Tap ⋮ or ⋯ at the top right.', 'Choose “Open in browser”.', 'In the browser, tap “Install app” again.'],
        ios_inapp: ['Tap ⋯ at the top right.', 'Choose “Open in Safari”.', 'Safari Share (⬆️) → “Add to Home Screen” → “Add”.'],
        ios: ['Tap the Share button at the bottom of Safari (⬆️).', 'Scroll down and tap “Add to Home Screen”.', 'Tap “Add” — the app icon appears on your screen.'],
        samsung: ['Tap ≡ at the bottom right (or top) of Samsung Internet.', 'Tap “Add to Home screen”.', 'Tap “Add” — the app icon appears on your screen.'],
        android: ['Tap ⋮ at the top right of Chrome.', 'Tap “Install app” or “Add to Home screen”.', 'Tap “Install” — the app icon appears on your screen.'],
        android_other: ['Open your browser menu (⋮ or ≡).', 'Choose “Add to Home screen”.', 'Tap “Add” — the app icon appears on your screen.'],
        desktop: ['Click the install icon at the right of the address bar.', 'Or ⋮ menu → “Install app”.', 'Click “Install” to run it as an app.']
      }
    },
    ja: {
      title: 'アプリをインストール',
      installing: '📲 アプリをインストール中です...',
      installingBody: '5〜10秒でホーム画面にアイコンができます。\nそのままお待ちください。',
      installingHint: 'まだアイコンが見えないときは、ホーム画面で下に引いて更新してから確認してください。',
      done: '✅ インストール完了！',
      doneBody: 'ホーム画面からアプリを開いてください。\nアドレスバーなしの全画面で開きます。',
      already: '✅ すでにアプリとしてインストール済みです',
      alreadyBody: 'ホーム画面のアイコンから開くと、アドレスバーなしで起動します。',
      guideTitle: 'インストール方法',
      dismissed: 'インストールをキャンセルしました。手動で追加するには：',
      close: '閉じる',
      ok: 'OK',
      copy: 'リンクをコピー',
      copied: 'コピーしました ✅',
      openChrome: 'Chromeで開く',
      openBrowser: 'Safariで開く',
      note: {
        kakao: 'いまカカオトークの中です。アプリ内ブラウザではインストールできません。',
        naver: 'いまNAVERアプリの中です。アプリ内ブラウザではインストールできません。',
        instagram: 'いまInstagramの中です。アプリ内ブラウザではインストールできません。',
        facebook: 'いまFacebook・Messengerの中です。アプリ内ブラウザではインストールできません。',
        line: 'いまLINEの中です。アプリ内ブラウザではインストールできません。',
        daum: 'いまDaumアプリの中です。アプリ内ブラウザではインストールできません。',
        inapp: 'いま他のアプリ内ブラウザです。そこではインストールできません。',
        ios_inapp: 'iPhoneのアプリ内ブラウザです。Safariで開くとインストールできます。',
        ios: 'iPhoneはSafariの共有ボタンからホーム画面に追加します。',
        samsung: 'Samsung Internetのメニューから追加できます。',
        android: 'Chromeのメニューからインストールできます。',
        android_other: 'お使いのブラウザのメニューから「ホーム画面に追加」を選んでください。',
        desktop: 'PCはアドレスバー右のインストールアイコンから追加できます。'
      },
      steps: {
        kakao: ['右上（または下）の ⋮ / ⋯ をタップ。', '「他のブラウザで開く」→ Chrome を選択。', 'Chromeで「アプリを入れる」をもう一度タップ。'],
        naver: ['右上の ⋮ をタップ。', '「他のブラウザで開く」を選択。', 'Chromeで「アプリを入れる」をもう一度。'],
        instagram: ['右上の ⋯ をタップ。', '「ブラウザで開く」を選択。', 'ブラウザで「アプリを入れる」をもう一度。'],
        facebook: ['右上の ⋯ をタップ。', '「ブラウザで開く」を選択。', 'ブラウザで「アプリを入れる」をもう一度。'],
        line: ['右上の ⋯ をタップ。', '「ブラウザで開く」を選択。', 'ブラウザで「アプリを入れる」をもう一度。'],
        daum: ['右上の ⋮ / ⋯ をタップ。', '「ブラウザで開く」を選択。', 'ブラウザで「アプリを入れる」をもう一度。'],
        inapp: ['右上の ⋮ / ⋯ をタップ。', '「ブラウザで開く」を選択。', 'ブラウザで「アプリを入れる」をもう一度。'],
        ios_inapp: ['右上の ⋯ をタップ。', '「Safariで開く」を選択。', 'Safari共有（⬆️）→「ホーム画面に追加」→「追加」。'],
        ios: ['Safari下の共有ボタン（⬆️）をタップ。', '下にスクロールして「ホーム画面に追加」。', '右上「追加」でホーム画面にアイコンができます。'],
        samsung: ['Samsung Internet 右下（または上）の ≡ をタップ。', '「ホーム画面に追加」をタップ。', '「追加」でアイコンができます。'],
        android: ['Chrome右上の ⋮ をタップ。', '「アプリをインストール」または「ホーム画面に追加」。', '「インストール」でアイコンができます。'],
        android_other: ['ブラウザのメニュー（⋮ / ≡）を開く。', '「ホーム画面に追加」を選ぶ。', '「追加」でアイコンができます。'],
        desktop: ['アドレスバー右のインストールアイコンをクリック。', 'なければ ⋮ メニュー →「アプリをインストール」。', '「インストール」でアプリとして開きます。']
      }
    },
    es: {
      title: 'Instalar app',
      installing: '📲 Instalando la app...',
      installingBody: 'El icono aparece en tu pantalla de inicio en 5–10 segundos.\nEspera un momento.',
      installingHint: '¿Aún no ves el icono? Ve a la pantalla de inicio, desliza hacia abajo para actualizar y comprueba otra vez.',
      done: '✅ ¡Instalada!',
      doneBody: 'Ábrela desde tu pantalla de inicio.\nSe abre a pantalla completa, sin barra de direcciones.',
      already: '✅ Ya está instalada',
      alreadyBody: 'Ábrela desde el icono de tu pantalla de inicio para usarla sin barra de direcciones.',
      guideTitle: 'Cómo instalar',
      dismissed: 'Instalación cancelada. Para añadirla tú mismo:',
      close: 'Cerrar',
      ok: 'OK',
      copy: 'Copiar enlace',
      copied: 'Copiado ✅',
      openChrome: 'Abrir en Chrome',
      openBrowser: 'Abrir en Safari',
      note: {
        kakao: 'Estás dentro de KakaoTalk. La instalación está bloqueada en su navegador.',
        naver: 'Estás dentro de la app NAVER. La instalación está bloqueada en su navegador.',
        instagram: 'Estás dentro de Instagram. La instalación está bloqueada en su navegador.',
        facebook: 'Estás dentro de Facebook o Messenger. La instalación está bloqueada en su navegador.',
        line: 'Estás dentro de LINE. La instalación está bloqueada en su navegador.',
        daum: 'Estás dentro de la app Daum. La instalación está bloqueada en su navegador.',
        inapp: 'Estás en el navegador de otra app. Ahí no se puede instalar.',
        ios_inapp: 'Estás en el navegador de una app de iPhone. Ábrelo en Safari para instalar.',
        ios: 'En iPhone, usa Compartir de Safari para añadirla a inicio.',
        samsung: 'En Samsung Internet, añádela desde el menú.',
        android: 'En Chrome, instálala desde el menú.',
        android_other: 'En el menú de tu navegador elige Añadir a pantalla de inicio.',
        desktop: 'En PC, usa el icono de instalar de la barra de direcciones.'
      },
      steps: {
        kakao: ['Toca ⋮ o ⋯ arriba (o abajo).', 'Elige “Abrir en otro navegador” → Chrome.', 'En Chrome, toca “Instalar app” otra vez.'],
        naver: ['Toca ⋮ arriba a la derecha.', 'Elige “Abrir en otro navegador”.', 'En Chrome, toca “Instalar app” otra vez.'],
        instagram: ['Toca ⋯ arriba a la derecha.', 'Elige “Abrir en el navegador”.', 'En el navegador, toca “Instalar app” otra vez.'],
        facebook: ['Toca ⋯ arriba a la derecha.', 'Elige “Abrir en el navegador”.', 'En el navegador, toca “Instalar app” otra vez.'],
        line: ['Toca ⋯ arriba a la derecha.', 'Elige “Abrir en el navegador”.', 'En el navegador, toca “Instalar app” otra vez.'],
        daum: ['Toca ⋮ o ⋯ arriba a la derecha.', 'Elige “Abrir en el navegador”.', 'En el navegador, toca “Instalar app” otra vez.'],
        inapp: ['Toca ⋮ o ⋯ arriba a la derecha.', 'Elige “Abrir en el navegador”.', 'En el navegador, toca “Instalar app” otra vez.'],
        ios_inapp: ['Toca ⋯ arriba a la derecha.', 'Elige “Abrir en Safari”.', 'Compartir (⬆️) → “Añadir a inicio” → “Añadir”.'],
        ios: ['Toca Compartir abajo en Safari (⬆️).', 'Baja y toca “Añadir a pantalla de inicio”.', 'Toca “Añadir”: el icono aparece en tu pantalla.'],
        samsung: ['Toca ≡ abajo a la derecha (o arriba) en Samsung Internet.', 'Toca “Añadir a pantalla de inicio”.', 'Toca “Añadir”: el icono aparece en tu pantalla.'],
        android: ['Toca ⋮ arriba a la derecha en Chrome.', 'Toca “Instalar app” o “Añadir a pantalla de inicio”.', 'Toca “Instalar”: el icono aparece en tu pantalla.'],
        android_other: ['Abre el menú del navegador (⋮ o ≡).', 'Elige “Añadir a pantalla de inicio”.', 'Toca “Añadir”: el icono aparece en tu pantalla.'],
        desktop: ['Haz clic en el icono de instalar de la barra de direcciones.', 'Si no está: menú ⋮ → “Instalar app”.', 'Haz clic en “Instalar” para abrirla como app.']
      }
    },
    zh: {
      title: '安装应用',
      installing: '📲 正在安装应用...',
      installingBody: '5~10 秒后主屏幕上会出现图标。\n请稍等片刻。',
      installingHint: '还没看到图标？回到主屏幕，从顶部向下拉一次刷新后再看看。',
      done: '✅ 安装完成！',
      doneBody: '请从主屏幕打开应用。\n将以无地址栏的全屏方式打开。',
      already: '✅ 已作为应用安装',
      alreadyBody: '从主屏幕上的图标打开即可，无需地址栏。',
      guideTitle: '如何安装应用',
      dismissed: '已取消安装。如需手动添加，请按以下步骤操作。',
      close: '关闭',
      ok: '确定',
      copy: '复制链接',
      copied: '已复制 ✅',
      openChrome: '用 Chrome 打开',
      openBrowser: '用 Safari 打开',
      note: {
        kakao: '你正在 KakaoTalk 内查看。KakaoTalk 内无法安装应用。',
        naver: '你正在 NAVER 应用内查看。应用内浏览器无法安装。',
        instagram: '你正在 Instagram 内查看。应用内浏览器无法安装。',
        facebook: '你正在 Facebook / Messenger 内查看。应用内浏览器无法安装。',
        line: '你正在 LINE 内查看。应用内浏览器无法安装。',
        daum: '你正在 Daum 应用内查看。应用内浏览器无法安装。',
        inapp: '你正在其他应用的内置浏览器中查看。那里无法安装。',
        ios_inapp: '你正在 iPhone 应用的内置浏览器中查看。请用 Safari 打开后再安装。',
        ios: 'iPhone 请用 Safari 的分享按钮添加到主屏幕。',
        samsung: '在三星互联网的菜单中可以添加到主屏幕。',
        android: '在 Chrome 菜单中可以安装应用。',
        android_other: '在当前浏览器的菜单中选择“添加到主屏幕”。',
        desktop: '在电脑浏览器地址栏的安装图标即可安装。'
      },
      steps: {
        kakao: ['点右上（或下方）的 ⋮ 或 ⋯ 按钮。', '选择“在其他浏览器中打开” → Chrome。', '在 Chrome 中再点一次“下载应用”即可安装。'],
        naver: ['点右上角的 ⋮。', '选择“在其他浏览器中打开”。', '在 Chrome 中再点一次“下载应用”。'],
        instagram: ['点右上角的 ⋯。', '选择“在浏览器中打开”。', '在浏览器中再点一次“下载应用”。'],
        facebook: ['点右上角的 ⋯。', '选择“在浏览器中打开”。', '在浏览器中再点一次“下载应用”。'],
        line: ['点右上角的 ⋯。', '选择“在浏览器中打开”。', '在浏览器中再点一次“下载应用”。'],
        daum: ['点右上角的 ⋮ 或 ⋯。', '选择“在浏览器中打开”。', '在浏览器中再点一次“下载应用”。'],
        inapp: ['点右上角的 ⋮ 或 ⋯。', '选择“在浏览器中打开”。', '在浏览器中再点一次“下载应用”。'],
        ios_inapp: ['点右上角的 ⋯。', '选择“用 Safari 打开”。', 'Safari 分享（⬆️）→“添加到主屏幕”→“添加”。'],
        ios: ['点 Safari 底部的分享按钮（⬆️）。', '向下滑，点“添加到主屏幕”。', '点右上角“添加”，主屏幕就会出现应用图标。'],
        samsung: ['点三星互联网右下（或上方）的 ≡ 菜单。', '点“添加到主屏幕”。', '点“添加”即可生成主屏幕图标。'],
        android: ['点 Chrome 右上角的 ⋮。', '点“安装应用”或“添加到主屏幕”。', '点“安装”即可生成主屏幕图标。'],
        android_other: ['打开浏览器菜单（⋮ 或 ≡）。', '选择“添加到主屏幕”。', '点“添加”即可生成主屏幕图标。'],
        desktop: ['点地址栏右侧的安装图标（显示器↓）。', '如果没有：点 ⋮ 菜单 →“安装应用”。', '点“安装”即可像应用一样打开。']
      }
    },

    vi: {
      title: 'Cài ứng dụng',
      installing: '📲 Đang cài ứng dụng...',
      installingBody: 'Sau 5–10 giây biểu tượng sẽ xuất hiện trên màn hình chính.\nVui lòng đợi một chút.',
      installingHint: 'Chưa thấy biểu tượng? Về màn hình chính, kéo xuống một lần để làm mới rồi kiểm tra lại.',
      done: '✅ Cài đặt xong!',
      doneBody: 'Hãy mở ứng dụng từ màn hình chính.\nỨng dụng chạy toàn màn hình, không có thanh địa chỉ.',
      already: '✅ Đã cài đặt dưới dạng ứng dụng',
      alreadyBody: 'Mở từ biểu tượng trên màn hình chính để không có thanh địa chỉ.',
      guideTitle: 'Cách cài đặt ứng dụng',
      dismissed: 'Bạn đã hủy cài đặt. Để tự thêm, hãy làm như sau:',
      close: 'Đóng',
      ok: 'OK',
      copy: 'Sao chép liên kết',
      copied: 'Đã sao chép ✅',
      openChrome: 'Mở bằng Chrome',
      openBrowser: 'Mở bằng Safari',
      note: {
        kakao: 'Bạn đang xem trong KakaoTalk. Trình duyệt trong KakaoTalk không cho cài đặt.',
        naver: 'Bạn đang xem trong ứng dụng NAVER. Trình duyệt trong ứng dụng không cho cài đặt.',
        instagram: 'Bạn đang xem trong Instagram. Trình duyệt trong ứng dụng không cho cài đặt.',
        facebook: 'Bạn đang xem trong Facebook hoặc Messenger. Trình duyệt trong ứng dụng không cho cài đặt.',
        line: 'Bạn đang xem trong LINE. Trình duyệt trong ứng dụng không cho cài đặt.',
        daum: 'Bạn đang xem trong ứng dụng Daum. Trình duyệt trong ứng dụng không cho cài đặt.',
        inapp: 'Bạn đang xem trong trình duyệt của ứng dụng khác. Không thể cài đặt ở đó.',
        ios_inapp: 'Bạn đang xem trong trình duyệt của ứng dụng iPhone. Hãy mở bằng Safari để cài đặt.',
        ios: 'Trên iPhone, dùng nút Chia sẻ của Safari để thêm vào màn hình chính.',
        samsung: 'Trong Samsung Internet, có thể thêm từ menu.',
        android: 'Trong Chrome, có thể cài ứng dụng từ menu.',
        android_other: 'Trong menu trình duyệt, chọn Thêm vào màn hình chính.',
        desktop: 'Trên PC, dùng biểu tượng cài đặt ở thanh địa chỉ.'
      },
      steps: {
        kakao: ['Nhấn ⋮ hoặc ⋯ ở góc trên phải (hoặc dưới).', 'Chọn “Mở bằng trình duyệt khác” → Chrome.', 'Trong Chrome, nhấn “Tải ứng dụng” lần nữa để cài.'],
        naver: ['Nhấn ⋮ ở góc trên phải.', 'Chọn “Mở bằng trình duyệt khác”.', 'Trong Chrome, nhấn “Tải ứng dụng” lần nữa.'],
        instagram: ['Nhấn ⋯ ở góc trên phải.', 'Chọn “Mở trong trình duyệt”.', 'Trong trình duyệt, nhấn “Tải ứng dụng” lần nữa.'],
        facebook: ['Nhấn ⋯ ở góc trên phải.', 'Chọn “Mở trong trình duyệt”.', 'Trong trình duyệt, nhấn “Tải ứng dụng” lần nữa.'],
        line: ['Nhấn ⋯ ở góc trên phải.', 'Chọn “Mở trong trình duyệt”.', 'Trong trình duyệt, nhấn “Tải ứng dụng” lần nữa.'],
        daum: ['Nhấn ⋮ hoặc ⋯ ở góc trên phải.', 'Chọn “Mở trong trình duyệt”.', 'Trong trình duyệt, nhấn “Tải ứng dụng” lần nữa.'],
        inapp: ['Nhấn ⋮ hoặc ⋯ ở góc trên phải.', 'Chọn “Mở trong trình duyệt”.', 'Trong trình duyệt, nhấn “Tải ứng dụng” lần nữa.'],
        ios_inapp: ['Nhấn ⋯ ở góc trên phải.', 'Chọn “Mở bằng Safari”.', 'Chia sẻ Safari (⬆️) → “Thêm vào màn hình chính” → “Thêm”.'],
        ios: ['Nhấn nút Chia sẻ ở dưới Safari (⬆️).', 'Cuộn xuống và nhấn “Thêm vào màn hình chính”.', 'Nhấn “Thêm” — biểu tượng ứng dụng xuất hiện trên màn hình.'],
        samsung: ['Nhấn ≡ ở dưới phải (hoặc trên) Samsung Internet.', 'Nhấn “Thêm vào màn hình chính”.', 'Nhấn “Thêm” — biểu tượng ứng dụng xuất hiện trên màn hình.'],
        android: ['Nhấn ⋮ ở góc trên phải của Chrome.', 'Nhấn “Cài ứng dụng” hoặc “Thêm vào màn hình chính”.', 'Nhấn “Cài đặt” — biểu tượng ứng dụng xuất hiện trên màn hình.'],
        android_other: ['Mở menu trình duyệt (⋮ hoặc ≡).', 'Chọn “Thêm vào màn hình chính”.', 'Nhấn “Thêm” — biểu tượng ứng dụng xuất hiện trên màn hình.'],
        desktop: ['Nhấn biểu tượng cài đặt ở bên phải thanh địa chỉ.', 'Nếu không có: menu ⋮ → “Cài ứng dụng”.', 'Nhấn “Cài đặt” để mở như ứng dụng.']
      }
    },

    id: {
      title: 'Pasang aplikasi',
      installing: '📲 Memasang aplikasi...',
      installingBody: 'Ikon akan muncul di layar utama dalam 5–10 detik.\nMohon tunggu sebentar.',
      installingHint: 'Ikon belum muncul? Pergi ke layar utama, tarik ke bawah sekali untuk menyegarkan, lalu periksa lagi.',
      done: '✅ Selesai dipasang!',
      doneBody: 'Buka aplikasi dari layar utama.\nAplikasi berjalan layar penuh tanpa bilah alamat.',
      already: '✅ Sudah terpasang sebagai aplikasi',
      alreadyBody: 'Buka dari ikon di layar utama agar berjalan tanpa bilah alamat.',
      guideTitle: 'Cara memasang aplikasi',
      dismissed: 'Pemasangan dibatalkan. Untuk menambah manual, lakukan ini:',
      close: 'Tutup',
      ok: 'OK',
      copy: 'Salin tautan',
      copied: 'Tersalin ✅',
      openChrome: 'Buka di Chrome',
      openBrowser: 'Buka di Safari',
      note: {
        kakao: 'Anda sedang berada di dalam KakaoTalk. Pemasangan diblokir di browser dalam aplikasi.',
        naver: 'Anda sedang berada di dalam aplikasi NAVER. Pemasangan diblokir di browser dalam aplikasi.',
        instagram: 'Anda sedang berada di dalam Instagram. Pemasangan diblokir di browser dalam aplikasi.',
        facebook: 'Anda sedang berada di dalam Facebook atau Messenger. Pemasangan diblokir di browser dalam aplikasi.',
        line: 'Anda sedang berada di dalam LINE. Pemasangan diblokir di browser dalam aplikasi.',
        daum: 'Anda sedang berada di dalam aplikasi Daum. Pemasangan diblokir di browser dalam aplikasi.',
        inapp: 'Anda sedang berada di browser aplikasi lain. Pemasangan diblokir di sana.',
        ios_inapp: 'Anda sedang berada di browser aplikasi iPhone. Buka di Safari untuk memasang.',
        ios: 'Di iPhone, gunakan tombol Bagikan Safari untuk menambahkan ke layar utama.',
        samsung: 'Di Samsung Internet, tambahkan dari menu.',
        android: 'Di Chrome, pasang dari menu.',
        android_other: 'Di menu browser Anda, pilih Tambahkan ke layar utama.',
        desktop: 'Di PC, gunakan ikon pemasangan di bilah alamat.'
      },
      steps: {
        kakao: ['Ketuk ⋮ atau ⋯ di kanan atas (atau bawah).', 'Pilih “Buka di browser lain” → Chrome.', 'Di Chrome, ketuk “Unduh aplikasi” lagi untuk memasang.'],
        naver: ['Ketuk ⋮ di kanan atas.', 'Pilih “Buka di browser lain”.', 'Di Chrome, ketuk “Unduh aplikasi” lagi.'],
        instagram: ['Ketuk ⋯ di kanan atas.', 'Pilih “Buka di browser”.', 'Di browser, ketuk “Unduh aplikasi” lagi.'],
        facebook: ['Ketuk ⋯ di kanan atas.', 'Pilih “Buka di browser”.', 'Di browser, ketuk “Unduh aplikasi” lagi.'],
        line: ['Ketuk ⋯ di kanan atas.', 'Pilih “Buka di browser”.', 'Di browser, ketuk “Unduh aplikasi” lagi.'],
        daum: ['Ketuk ⋮ atau ⋯ di kanan atas.', 'Pilih “Buka di browser”.', 'Di browser, ketuk “Unduh aplikasi” lagi.'],
        inapp: ['Ketuk ⋮ atau ⋯ di kanan atas.', 'Pilih “Buka di browser”.', 'Di browser, ketuk “Unduh aplikasi” lagi.'],
        ios_inapp: ['Ketuk ⋯ di kanan atas.', 'Pilih “Buka di Safari”.', 'Bagikan Safari (⬆️) → “Tambahkan ke Layar Utama” → “Tambah”.'],
        ios: ['Ketuk tombol Bagikan di bawah Safari (⬆️).', 'Gulir ke bawah dan ketuk “Tambahkan ke Layar Utama”.', 'Ketuk “Tambah” — ikon aplikasi muncul di layar Anda.'],
        samsung: ['Ketuk ≡ di kanan bawah (atau atas) Samsung Internet.', 'Ketuk “Tambahkan ke layar utama”.', 'Ketuk “Tambah” — ikon aplikasi muncul di layar Anda.'],
        android: ['Ketuk ⋮ di kanan atas Chrome.', 'Ketuk “Pasang aplikasi” atau “Tambahkan ke layar utama”.', 'Ketuk “Pasang” — ikon aplikasi muncul di layar Anda.'],
        android_other: ['Buka menu browser (⋮ atau ≡).', 'Pilih “Tambahkan ke layar utama”.', 'Ketuk “Tambah” — ikon aplikasi muncul di layar Anda.'],
        desktop: ['Klik ikon pemasangan di kanan bilah alamat.', 'Jika tidak ada: menu ⋮ → “Pasang aplikasi”.', 'Klik “Pasang” untuk membukanya seperti aplikasi.']
      }
    },

  };

  /* ---------------- 상태 ---------------- */
  var lang = 'ko';
  var deferred = null;
  var overlay = null;
  var hintTimer = null;
  var closeTimer = null;

  function normLang(l) {
    l = String(l || '').slice(0, 2).toLowerCase();
    return STR[l] ? l : null;
  }
  function t(key) {
    var pack = STR[normLang(lang) || 'en'] || STR.en;
    return pack[key];
  }
  function noteFor(key) { return t('note')[key] || ''; }
  function stepsFor(key) { return t('steps')[key] || t('steps').android; }

  function ua() { return navigator.userAgent || ''; }
  function isStandalone() {
    try {
      // 설치 안내(beforeinstallprompt)를 받았다면 아직 설치 전이다 — 미디어쿼리 오판보다 우선한다.
      if (deferred) return false;
      // iOS 홈화면 실행은 이 값만 신뢰한다.
      if (navigator.standalone === true) return true;
      if (!window.matchMedia) return false;
      // display-mode: fullscreen 은 '설치됨'의 증거가 아니다(전체화면 웹·인앱 브라우저에서도 참).
      if (window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.matchMedia('(display-mode: minimal-ui)').matches) return true;
      if (window.matchMedia('(display-mode: window-controls-overlay)').matches) return true;
    } catch (e) {}
    return false;
  }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(ua()) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function detect() {
    if (isStandalone()) return 'installed';
    var u = ua();
    var inapp =
      /KAKAOTALK/i.test(u) ? 'kakao' :
      /NAVER\(inapp/i.test(u) ? 'naver' :
      /Instagram/i.test(u) ? 'instagram' :
      /FBAN|FBAV|FB_IAB|Messenger/i.test(u) ? 'facebook' :
      /Line\//i.test(u) ? 'line' :
      /DaumApps/i.test(u) ? 'daum' :
      /everytime|Twitter|Snapchat|TikTok|musical_ly|BAND/i.test(u) ? 'inapp' : '';
    if (isIOS()) return inapp ? 'ios_inapp' : 'ios';
    if (inapp) return inapp;
    if (/SamsungBrowser/i.test(u)) return 'samsung';
    if (/Android/i.test(u)) return /Chrome\/|CriOS|EdgA/i.test(u) ? 'android' : 'android_other';
    if (/Mobile/i.test(u)) return 'android_other';
    return 'desktop';
  }
  function appUrl() {
    try {
      var link = document.querySelector('link[rel="manifest"]');
      if (link) {
        var abs = new URL(link.getAttribute('href'), location.href);
        return abs.origin + abs.pathname.replace(/[^/]*$/, '');
      }
    } catch (e) {}
    return location.origin + location.pathname;
  }
  function intentUrl() {
    var base = appUrl();
    var host = base.replace(/^https?:\/\//, '');
    return 'intent://' + host + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
      encodeURIComponent(base) + ';end';
  }

  /* 글꼴에 없는 특수문자(⋮ ⋯ ≡)가 □(두부)로 깨지지 않도록 인라인 SVG 아이콘으로 바꾼다. */
  function svgDots(vertical) {
    var c = vertical
      ? '<circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/>'
      : '<circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/>';
    return '<svg class="iux-dots" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">' + c + '</svg>';
  }
  var svgMenu = '<svg class="iux-dots" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  function safeGlyphs(text) {
    return String(text == null ? '' : text)
      .replace(/⋮/g, svgDots(true))
      .replace(/⋯/g, svgDots(false))
      .replace(/≡/g, svgMenu);
  }

  /* ---------------- 스타일 ---------------- */
  function injectStyle() {
    if (document.getElementById('installux-style')) return;
    var css = '' +
      '#installux-root{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:18px;' +
        'background:rgba(6,10,20,.62);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);' +
        'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;}' +
      '#installux-root *{box-sizing:border-box;}' +
      '.iux-card{position:relative;width:100%;max-width:380px;max-height:88vh;overflow:auto;background:#fff;color:#111827;' +
        'border-radius:20px;padding:22px 20px 18px;box-shadow:0 24px 70px -20px rgba(0,0,0,.55);text-align:center;' +
        'animation:iux-in .18s ease-out;}' +
      '@keyframes iux-in{from{transform:translateY(10px) scale(.98);opacity:0}to{transform:none;opacity:1}}' +
      '.iux-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border:0;border-radius:50%;background:#f1f5f9;' +
        'color:#475569;font-size:16px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}' +
      '.iux-ico{font-size:34px;line-height:1;margin:2px 0 10px;}' +
      '.iux-h{margin:0 0 6px;font-size:18px;font-weight:800;letter-spacing:-.02em;color:#0f172a;}' +
      '.iux-p{margin:0;font-size:13.5px;line-height:1.6;color:#4b5563;white-space:pre-line;}' +
      '.iux-note{margin:14px 0 0;padding:10px 12px;border-radius:12px;background:#fff7ed;color:#9a3412;' +
        'font-size:12.5px;line-height:1.55;text-align:left;font-weight:600;}' +
      '.iux-steps{margin:14px 0 0;padding:0;list-style:none;text-align:left;}' +
      '.iux-steps li{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid #f1f5f9;' +
        'font-size:13px;line-height:1.5;color:#374151;}' +
      '.iux-steps li:first-child{border-top:0;}' +
      '.iux-n{flex:0 0 auto;width:20px;height:20px;margin-top:1px;border-radius:50%;background:#eef2ff;color:#4338ca;' +
        'font-size:11.5px;font-weight:800;display:flex;align-items:center;justify-content:center;}' +
      '.iux-url{margin:14px 0 0;padding:9px 10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;' +
        'font-size:11.5px;color:#64748b;word-break:break-all;text-align:left;}' +
      '.iux-btn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:8px;padding:13px 14px;' +
        'border:0;border-radius:14px;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;text-decoration:none;' +
        '-webkit-tap-highlight-color:transparent;}' +
      '.iux-btn.primary{background:#111827;color:#fff;}' +
      '.iux-btn.primary:active{transform:scale(.99);}' +
      '.iux-btn.ghost{background:#f1f5f9;color:#334155;}' +
      '.iux-spin{width:42px;height:42px;margin:6px auto 14px;border-radius:50%;' +
        'border:4px solid #e5e7eb;border-top-color:#2563eb;animation:iux-spin .9s linear infinite;}' +
      '@keyframes iux-spin{to{transform:rotate(360deg)}}' +
      '.iux-hint{margin:14px 0 0;font-size:12px;line-height:1.55;color:#64748b;text-align:left;' +
        'background:#f8fafc;border-radius:10px;padding:10px;}' +
      '.iux-dots{display:inline-block;vertical-align:-2px;margin:0 1px;color:inherit;}';
    var st = document.createElement('style');
    st.id = 'installux-style';
    st.appendChild(document.createTextNode(css));
    document.head.appendChild(st);
  }

  /* ---------------- 오버레이 ---------------- */
  function close() {
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
  }
  function shell(inner) {
    injectStyle();
    close();
    overlay = document.createElement('div');
    overlay.id = 'installux-root';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    var card = document.createElement('div');
    card.className = 'iux-card';
    card.innerHTML = inner;
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'iux-x';
    x.setAttribute('aria-label', t('close'));
    /* 글꼴에 ✕ 글자가 없으면 ☒/네모로 깨지므로 아이콘(SVG)으로 그린다 */
    x.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.addEventListener('click', close);
    card.appendChild(x);
    overlay.appendChild(card);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);
    var onKey = function (e) { if (e.key === 'Escape') { document.removeEventListener('keydown', onKey); close(); } };
    document.addEventListener('keydown', onKey);
    return card;
  }
  function btn(label, kind, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'iux-btn ' + (kind || 'primary');
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }
  function copyLink() {
    var url = appUrl();
    var done = function () {
      var el = document.getElementById('iux-copy');
      if (el) el.textContent = t('copied');
    };
    function legacy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = url; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta); done();
      } catch (e) {}
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, legacy);
      } else legacy();
    } catch (e) { legacy(); }
  }

  function showAlready() {
    var c = shell('<div class="iux-ico">✅</div><h2 class="iux-h">' + t('already') + '</h2>' +
      '<p class="iux-p">' + t('alreadyBody') + '</p>');
    c.appendChild(btn(t('ok'), 'primary', close));
  }

  function showInstalling() {
    var c = shell('<div class="iux-spin" aria-hidden="true"></div>' +
      '<h2 class="iux-h" id="iux-installing">' + t('installing') + '</h2>' +
      '<p class="iux-p">' + t('installingBody') + '</p>' +
      '<p class="iux-hint" id="iux-hint" style="display:none">' + t('installingHint') + '</p>');
    hintTimer = setTimeout(function () {
      var h = document.getElementById('iux-hint');
      if (h) h.style.display = '';
    }, 12000);
  }

  function showDone() {
    var c = shell('<div class="iux-ico">🎉</div><h2 class="iux-h" id="iux-done">' + t('done') + '</h2>' +
      '<p class="iux-p">' + t('doneBody') + '</p>');
    c.appendChild(btn(t('ok'), 'primary', close));
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(close, 14000);
  }

  function showGuide(opts) {
    opts = opts || {};
    var key = opts.platform || detect();
    if (key === 'installed') return showAlready();
    var steps = stepsFor(key);
    var note = noteFor(key);
    var isInApp = /^(kakao|naver|instagram|facebook|line|daum|inapp)$/.test(key);
    var html = '<div class="iux-ico">📲</div><h2 class="iux-h">' + t('guideTitle') + '</h2>';
    if (opts.dismissed) html += '<p class="iux-p">' + t('dismissed') + '</p>';
    if (note) html += '<p class="iux-note">' + safeGlyphs(note) + '</p>';
    html += '<ol class="iux-steps">';
    for (var i = 0; i < steps.length; i++) {
      html += '<li><span class="iux-n">' + (i + 1) + '</span><span>' + safeGlyphs(steps[i]) + '</span></li>';
    }
    html += '</ol>';
    html += '<div class="iux-url">' + appUrl() + '</div>';
    var c = shell(html);
    if (isInApp) {
      var opener = document.createElement('a');
      opener.className = 'iux-btn primary';
      opener.href = intentUrl();
      opener.target = '_blank';
      opener.rel = 'noopener';
      opener.textContent = '🌐 ' + t('openChrome');
      c.appendChild(opener);
    } else if (key === 'ios_inapp') {
      c.appendChild(btn('🧭 ' + t('openBrowser'), 'primary', function () { close(); }));
    }
    var cp = btn('🔗 ' + t('copy'), 'ghost', copyLink);
    cp.id = 'iux-copy';
    c.appendChild(cp);
    c.appendChild(btn(t('close'), 'ghost', close));
  }

  /* ---------------- 설치 실행 ---------------- */
  function start() {
    if (isStandalone()) return showAlready();
    if (!deferred) return showGuide();
    var dp = deferred;
    deferred = null;
    try {
      dp.prompt();
      var choice = dp.userChoice;
      if (choice && choice.then) {
        choice.then(function (r) {
          if (r && r.outcome === 'accepted') showInstalling();
          else showGuide({ dismissed: true });
        }).catch(function () { showGuide(); });
      } else {
        showInstalling();
      }
    } catch (e) {
      showGuide();
    }
  }

  /* ---------------- 이벤트 ---------------- */
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', function (e) {
      try { e.preventDefault(); } catch (err) {}
      deferred = e;
    });
    window.addEventListener('appinstalled', function () {
      deferred = null;
      showDone();
    });
    try {
      var mq = window.matchMedia && window.matchMedia('(display-mode: standalone)');
      if (mq && mq.addEventListener) {
        mq.addEventListener('change', function (ev) { if (ev.matches) showDone(); });
      }
    } catch (e) {}
    var guess = normLang(document.documentElement.getAttribute('lang') || navigator.language || 'ko');
    if (guess) lang = guess;
  }

  window.InstallUX = {
    start: start,
    guide: showGuide,
    installing: showInstalling,
    done: showDone,
    close: close,
    setLang: function (l) { var n = normLang(l); if (n) lang = n; return lang; },
    platform: detect,
    isStandalone: isStandalone,
    hasPrompt: function () { return !!deferred; },
    url: appUrl
  };
})();
