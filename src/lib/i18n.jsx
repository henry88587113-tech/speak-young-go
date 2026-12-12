/**
 * i18n.jsx — 영고 화면 언어 전환 (한국어·영어·일본어·중국어·스페인어·베트남어)
 *
 * · 상단 지구본 버튼의 언어를 고르면 이 컨텍스트의 lang 이 바뀌고,
 *   useI18n().t('키') 로 화면 문구가 즉시 바뀐다.
 * · 선택값은 이 브라우저에 저장되어 다음 방문에도 유지된다.
 * · 번역이 없는 키는 한국어 → 키 이름 순서로 대체된다(빈칸이 생기지 않게).
 * · 설치 안내(InstallUX)도 같은 언어를 쓰도록 document.lang 과 InstallUX.setLang 을 함께 맞춘다.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const LANGUAGES = [
  { code: "ko", short: "KO", label: "한국어", htmlLang: "ko" },
  { code: "en", short: "EN", label: "English", htmlLang: "en" },
  { code: "ja", short: "JA", label: "日本語", htmlLang: "ja" },
  { code: "zh", short: "ZH", label: "中文", htmlLang: "zh-CN" },
  { code: "es", short: "ES", label: "Español", htmlLang: "es" },
  { code: "vi", short: "VI", label: "Tiếng Việt", htmlLang: "vi" },
];

export const STORAGE_KEY = "younggo_lang";

const ko = {
  app: {
    install: "앱 다운로드",
    installShort: "설치",
    installTitle: "홈 화면에 앱으로 설치",
  },
  nav: {
    about: "영고 소개",
    learning: "학습하기",
    community: "커뮤니티",
    mypage: "마이페이지",
    aboutClick: "영고클릭 소개",
    learnSystem: "학습 시스템 및 교육 소개",
    curriculum: "학습과정",
    zoomGuide: "Zoom 수업 안내",
    company: "회사소개",
    englishLearning: "영어 학습",
    gameLearning: "게임학습",
    webzine: "웹교재실",
    listeningTextbook: "🎧 듣고 따라 말하기 교재",
    myPdf: "📄 내 이미지/PDF로 듣기",
    notice: "공지사항",
    younggoTv: "영고클릭 TV",
    ranking: "랭킹",
    myReport: "내 학습기록",
    diary: "일기장",
    settings: "설정",
    dashboard: "대시보드",
    report: "결과지",
    users: "사용자관리",
    instructors: "강사관리",
    content: "콘텐츠",
    stats: "통계",
    adminMode: "관리자 모드",
    admin: "관리자",
    instructor: "강사",
    parent: "학부모",
    learner: "학습자",
    logout: "로그아웃",
    login: "로그인",
    signup: "회원가입",
    menuOpen: "메뉴 열기",
    comingSoon: "준비중",
    languageLabel: "언어 선택",
  },
  hero: {
    badge: "원하는 방법으로 자유롭게 시작하는 영어 공부",
    titleA: "영어를 ",
    titleBold: "보고",
    titleB: ",",
    titleC: "듣고, 따라 말하세요!",
    desc: "디지털 교재로 보면서, 페이지마다 준비된 영어 음성을 듣고, 문장을 반복해 따라 말하세요. 말한 문장과 학습 시간은 자동으로 기록되어 나의 학습기록에서 확인할 수 있습니다.",
    game: "영어 게임",
    gameSub: "재미있는 반복학습",
    book: "웹교재",
    bookSub: "단계별 자기주도 학습",
    video: "외국인 수업",
    videoSub: "실제 영어회화 연습",
    ctaStart: "게임학습 시작하기",
    ctaBook: "영어 교재 보기",
    ctaInstall: "앱 다운로드",
    zoom: "외국인 수업 알아보기",
  },
  webzine: {
    title: "웹교재실",
    subtitle: "영어 교재를 검색하고 나의 학습 수준에 맞는 교재를 찾아보세요",
    searchPlaceholder: "교재 제목, 설명, 키워드로 검색",
    all: "전체",
    sublevel: "세부단계",
    category: "분류",
    sort: "정렬",
    sortDefault: "기본순",
    sortTitle: "제목순",
    sortNew: "신규순",
    loading: "교재를 불러오는 중...",
    loadFailTitle: "교재를 불러오지 못했어요",
    loadFailBody: "잠시 후 다시 시도해주세요",
    retry: "다시 시도",
    emptyNone: "등록된 교재가 아직 없습니다",
    emptyNoneBody: "교재가 등록되면 이곳에 표시됩니다",
    emptySearch: "검색 결과가 없습니다",
    emptySearchBody: "다른 검색어나 필터로 시도해보세요",
    views: "{n}회 열람",
    accessPaid: "유료",
    accessFree: "무료",
    accessSample: "샘플",
    accessAssigned: "개별 지정",
    badgeSample: "샘플",
    btnFlip: "📖 책 넘겨보기",
    btnOpen: "교재 열기",
    btnSite: "사이트에서 보기",
    btnSample: "샘플 보기",
    btnFullLocked: "전체 보기",
    lockedTitle: "전체 열람 기능은 준비 중입니다",
    coverAria: "표지를 눌러 책 넘겨보기",
    listenStudy: "듣기 학습",
    flipHint: "표지를 눌러도 책이 열립니다",
    cat: { 단어: "단어", 독해: "독해", 문법: "문법", 문장: "문장", 회화: "회화" },
  },
  flip: {
    coverBadge: "표지",
    pageOf: "{cur} / {total}",
    prev: "이전 쪽",
    next: "다음 쪽",
    listen: "듣기",
    listenAria: "{text} 듣기",
    close: "닫기",
    meaning: "뜻",
    example: "예문",
    sentence: "영어 문장",
    startHint: "표지를 넘겨 첫 장을 펼쳐 보세요",
    keyHint: "← → 키로도 넘길 수 있어요",
    toastAudio: "이 브라우저에서는 음성 재생을 지원하지 않습니다",
    openFull: "전체 화면으로 보기",
    plateTitle: "이렇게 공부해요",
    howTo1: "표지·쪽을 누르거나 ← → 키로 넘겨요",
    howTo2: "🔊 를 눌러 영어 문장을 들어요",
    howTo3: "한글 뜻과 예문까지 같이 확인해요",
    pagesLabel: "{n}쪽",
  },
  login: {
    title: "로그인",
    subtitle: "역할을 선택하면 바로 시작합니다",
    hint: "역할을 고르면 그 역할의 화면으로 들어갑니다. 로그인 상태는 이 브라우저에 저장됩니다.",
    backHome: "홈으로 돌아가기",
  },
};

const en = {
  app: { install: "Install app", installShort: "Install", installTitle: "Install as an app on your home screen" },
  nav: {
    about: "About", learning: "Learn", community: "Community", mypage: "My page",
    aboutClick: "About YoungGo Click", learnSystem: "Learning system", curriculum: "Curriculum",
    zoomGuide: "Zoom class guide", company: "Company",
    englishLearning: "English study", gameLearning: "Games", webzine: "Web textbooks",
    listeningTextbook: "🎧 Listen & repeat books", myPdf: "📄 Listen with my image/PDF",
    notice: "Notices", younggoTv: "YoungGo Click TV", ranking: "Ranking",
    myReport: "My records", diary: "Diary", settings: "Settings",
    dashboard: "Dashboard", report: "Report", users: "Users", instructors: "Instructors",
    content: "Content", stats: "Statistics", adminMode: "Admin mode",
    admin: "Admin", instructor: "Instructor", parent: "Parent", learner: "Learner",
    logout: "Log out", login: "Log in", signup: "Sign up",
    menuOpen: "Open menu", comingSoon: "Soon", languageLabel: "Select language",
  },
  hero: {
    badge: "Start English your own way, freely",
    titleA: "See it, ", titleBold: "hear it", titleB: ",",
    titleC: "and say it back!",
    desc: "Read the digital textbooks, listen to the English audio prepared for each page, and repeat each sentence aloud. What you say and how long you study are recorded automatically in My records.",
    game: "English games", gameSub: "Fun repetition", book: "Web textbooks", bookSub: "Self-paced levels",
    video: "Native classes", videoSub: "Real conversation practice",
    ctaStart: "Start learning with games", ctaBook: "See textbooks", ctaInstall: "Install app",
    zoom: "About native classes",
  },
  webzine: {
    title: "Web textbooks",
    subtitle: "Search the textbooks and find the one that fits your level",
    searchPlaceholder: "Search by title, description or keyword",
    all: "All", sublevel: "Sub-level", category: "Category", sort: "Sort",
    sortDefault: "Default", sortTitle: "Title", sortNew: "Newest",
    loading: "Loading textbooks...",
    loadFailTitle: "Could not load the textbooks", loadFailBody: "Please try again in a moment",
    retry: "Try again",
    emptyNone: "No textbooks yet", emptyNoneBody: "Textbooks will appear here once added",
    emptySearch: "No results", emptySearchBody: "Try another keyword or filter",
    views: "{n} views",
    accessPaid: "Paid", accessFree: "Free", accessSample: "Sample", accessAssigned: "Assigned",
    badgeSample: "Sample",
    btnFlip: "📖 Turn the pages", btnOpen: "Open book", btnSite: "View on site",
    btnSample: "See sample", btnFullLocked: "Full view",
    lockedTitle: "Full view is not ready yet",
    coverAria: "Tap the cover to turn the pages",
    listenStudy: "Listening study",
    flipHint: "Tap the cover to open the book",
    cat: { 단어: "Words", 독해: "Reading", 문법: "Grammar", 문장: "Sentences", 회화: "Conversation" },
  },
  flip: {
    coverBadge: "Cover", pageOf: "{cur} / {total}",
    prev: "Previous", next: "Next", listen: "Listen", listenAria: "Listen to {text}",
    close: "Close", meaning: "Meaning", example: "Example", sentence: "Sentence",
    startHint: "Turn the cover to open the first page",
    keyHint: "You can also use the ← → keys",
    toastAudio: "This browser cannot play speech audio",
    openFull: "Open full screen",
    plateTitle: "How to study",
    howTo1: "Tap a page or use the ← → keys to turn",
    howTo2: "Tap 🔊 to hear the English sentence",
    howTo3: "Check the Korean meaning and the example",
    pagesLabel: "{n} pages",
  },
  login: {
    title: "Log in",
    subtitle: "Choose a role to start right away",
    hint: "Picking a role signs you in as that role. Your sign-in is stored in this browser.",
    backHome: "Back to home",
  },
};

const ja = {
  app: { install: "アプリをダウンロード", installShort: "インストール", installTitle: "ホーム画面にアプリとして追加" },
  nav: {
    about: "紹介", learning: "学習", community: "コミュニティ", mypage: "マイページ",
    aboutClick: "ヤングゴクリック紹介", learnSystem: "学習システムと教育紹介", curriculum: "カリキュラム",
    zoomGuide: "Zoom授業案内", company: "会社紹介",
    englishLearning: "英語学習", gameLearning: "ゲーム学習", webzine: "ウェブ教材室",
    listeningTextbook: "🎧 聞いて話す教材", myPdf: "📄 自分の画像/PDFで聞く",
    notice: "お知らせ", younggoTv: "ヤングゴクリックTV", ranking: "ランキング",
    myReport: "学習記録", diary: "日記", settings: "設定",
    dashboard: "ダッシュボード", report: "成績表", users: "ユーザー管理", instructors: "講師管理",
    content: "コンテンツ", stats: "統計", adminMode: "管理者モード",
    admin: "管理者", instructor: "講師", parent: "保護者", learner: "学習者",
    logout: "ログアウト", login: "ログイン", signup: "会員登録",
    menuOpen: "メニューを開く", comingSoon: "準備中", languageLabel: "言語を選択",
  },
  hero: {
    badge: "好きな方法で自由に始める英語学習",
    titleA: "英語を", titleBold: "見て", titleB: "、",
    titleC: "聞いて、話してみましょう！",
    desc: "デジタル教材を見ながら、ページごとに用意された英語音声を聞き、文を繰り返して話してください。話した文と学習時間は自動で記録され、学習記録で確認できます。",
    game: "英語ゲーム", gameSub: "楽しい反復学習", book: "ウェブ教材", bookSub: "段階別の自習",
    video: "外国人レッスン", videoSub: "実際の英会話練習",
    ctaStart: "ゲーム学習を始める", ctaBook: "英語教材を見る", ctaInstall: "アプリをダウンロード",
    zoom: "外国人レッスンを見る",
  },
  webzine: {
    title: "ウェブ教材室",
    subtitle: "英語教材を検索して、自分のレベルに合う教材を探しましょう",
    searchPlaceholder: "タイトル・説明・キーワードで検索",
    all: "すべて", sublevel: "細分レベル", category: "分類", sort: "並び替え",
    sortDefault: "基本順", sortTitle: "タイトル順", sortNew: "新しい順",
    loading: "教材を読み込み中...",
    loadFailTitle: "教材を読み込めませんでした", loadFailBody: "しばらくしてからもう一度お試しください",
    retry: "再試行",
    emptyNone: "登録された教材がまだありません", emptyNoneBody: "教材が登録されるとここに表示されます",
    emptySearch: "検索結果がありません", emptySearchBody: "別のキーワードやフィルターでお試しください",
    views: "{n}回閲覧",
    accessPaid: "有料", accessFree: "無料", accessSample: "サンプル", accessAssigned: "個別指定",
    badgeSample: "サンプル",
    btnFlip: "📖 ページをめくる", btnOpen: "教材を開く", btnSite: "サイトで見る",
    btnSample: "サンプルを見る", btnFullLocked: "全体を見る",
    lockedTitle: "全体閲覧機能は準備中です",
    coverAria: "表紙をタップしてページをめくる",
    listenStudy: "聞き取り学習",
    flipHint: "表紙をタップしても本が開きます",
    cat: { 단어: "単語", 독해: "読解", 문법: "文法", 문장: "文", 회화: "会話" },
  },
  flip: {
    coverBadge: "表紙", pageOf: "{cur} / {total}",
    prev: "前のページ", next: "次のページ", listen: "聞く", listenAria: "{text} を聞く",
    close: "閉じる", meaning: "意味", example: "例文", sentence: "英文",
    startHint: "表紙をめくって最初のページを開いてください",
    keyHint: "← → キーでもめくれます",
    toastAudio: "このブラウザでは音声再生に対応していません",
    openFull: "全画面で見る",
    plateTitle: "こんなふうに勉強します",
    howTo1: "ページをタップ、または ← → キーでめくる",
    howTo2: "🔊 を押して英文を聞く",
    howTo3: "意味と例文も一緒に確かめる",
    pagesLabel: "{n}ページ",
  },
  login: {
    title: "ログイン",
    subtitle: "役割を選ぶとすぐに始めます",
    hint: "役割を選ぶとその役割の画面に入ります。ログイン状態はこのブラウザに保存されます。",
    backHome: "ホームに戻る",
  },
};

const zh = {
  app: { install: "下载应用", installShort: "安装", installTitle: "添加到主屏幕作为应用" },
  nav: {
    about: "介绍", learning: "学习", community: "社区", mypage: "我的页面",
    aboutClick: "永高点击介绍", learnSystem: "学习系统与教育介绍", curriculum: "课程",
    zoomGuide: "Zoom 课程指南", company: "公司介绍",
    englishLearning: "英语学习", gameLearning: "游戏学习", webzine: "网络教材室",
    listeningTextbook: "🎧 听读跟读教材", myPdf: "📄 用我的图片/PDF听",
    notice: "公告", younggoTv: "永高点击 TV", ranking: "排名",
    myReport: "我的学习记录", diary: "日记", settings: "设置",
    dashboard: "仪表板", report: "成绩报告", users: "用户管理", instructors: "讲师管理",
    content: "内容", stats: "统计", adminMode: "管理员模式",
    admin: "管理员", instructor: "讲师", parent: "家长", learner: "学习者",
    logout: "退出登录", login: "登录", signup: "注册",
    menuOpen: "打开菜单", comingSoon: "准备中", languageLabel: "选择语言",
  },
  hero: {
    badge: "用你喜欢的方式自由开始英语学习",
    titleA: "看英语，", titleBold: "听英语", titleB: "，",
    titleC: "跟着说出来！",
    desc: "一边看数字教材，一边听每页准备好的英语音频，并跟着重复句子。说出的句子和学习时间会自动记录，可在学习记录中查看。",
    game: "英语游戏", gameSub: "有趣的重复学习", book: "网络教材", bookSub: "分级自主学习",
    video: "外教课程", videoSub: "真实英语会话练习",
    ctaStart: "开始游戏学习", ctaBook: "查看英语教材", ctaInstall: "下载应用",
    zoom: "了解外教课程",
  },
  webzine: {
    title: "网络教材室",
    subtitle: "搜索英语教材，找到适合你水平的教材",
    searchPlaceholder: "按标题、说明或关键词搜索",
    all: "全部", sublevel: "细分阶段", category: "分类", sort: "排序",
    sortDefault: "默认顺序", sortTitle: "标题顺序", sortNew: "最新顺序",
    loading: "正在加载教材...",
    loadFailTitle: "无法加载教材", loadFailBody: "请稍后再试",
    retry: "重试",
    emptyNone: "还没有登记的教材", emptyNoneBody: "教材登记后会显示在这里",
    emptySearch: "没有搜索结果", emptySearchBody: "请尝试其他关键词或筛选条件",
    views: "{n}次浏览",
    accessPaid: "付费", accessFree: "免费", accessSample: "样例", accessAssigned: "个别指定",
    badgeSample: "样例",
    btnFlip: "📖 翻书看看", btnOpen: "打开教材", btnSite: "在网站上查看",
    btnSample: "查看样例", btnFullLocked: "完整查看",
    lockedTitle: "完整查看功能正在准备中",
    coverAria: "点击封面翻书",
    listenStudy: "听力学习",
    flipHint: "点击封面也会打开书本",
    cat: { 단어: "单词", 독해: "阅读", 문법: "语法", 문장: "句子", 회화: "会话" },
  },
  flip: {
    coverBadge: "封面", pageOf: "{cur} / {total}",
    prev: "上一页", next: "下一页", listen: "收听", listenAria: "收听 {text}",
    close: "关闭", meaning: "意思", example: "例句", sentence: "英文句子",
    startHint: "翻开封面开始第一页",
    keyHint: "也可以用 ← → 键翻页",
    toastAudio: "此浏览器不支持语音播放",
    openFull: "全屏查看",
    plateTitle: "这样学习",
    howTo1: "点击页面或用 ← → 键翻页",
    howTo2: "点 🔊 听英文句子",
    howTo3: "同时查看中文释义和例句",
    pagesLabel: "{n}页",
  },
  login: {
    title: "登录",
    subtitle: "选择角色即可立即开始",
    hint: "选择角色后会以该角色登录。登录状态保存在此浏览器中。",
    backHome: "返回首页",
  },
};

const es = {
  app: { install: "Descargar app", installShort: "Instalar", installTitle: "Instalar como app en la pantalla de inicio" },
  nav: {
    about: "Acerca de", learning: "Aprender", community: "Comunidad", mypage: "Mi página",
    aboutClick: "Sobre YoungGo Click", learnSystem: "Sistema de aprendizaje", curriculum: "Plan de estudios",
    zoomGuide: "Guía de clases Zoom", company: "Empresa",
    englishLearning: "Estudio de inglés", gameLearning: "Juegos", webzine: "Libros web",
    listeningTextbook: "🎧 Libros de escucha", myPdf: "📄 Escuchar con mi imagen/PDF",
    notice: "Avisos", younggoTv: "YoungGo Click TV", ranking: "Ranking",
    myReport: "Mis registros", diary: "Diario", settings: "Ajustes",
    dashboard: "Panel", report: "Informe", users: "Usuarios", instructors: "Profesores",
    content: "Contenido", stats: "Estadísticas", adminMode: "Modo admin",
    admin: "Admin", instructor: "Profesor", parent: "Padre", learner: "Estudiante",
    logout: "Cerrar sesión", login: "Iniciar sesión", signup: "Registrarse",
    menuOpen: "Abrir menú", comingSoon: "Pronto", languageLabel: "Elegir idioma",
  },
  hero: {
    badge: "Empieza inglés como quieras, con libertad",
    titleA: "Mira el inglés, ", titleBold: "escúchalo", titleB: ",",
    titleC: "¡y repítelo!",
    desc: "Lee los libros digitales, escucha el audio de inglés preparado para cada página y repite cada frase en voz alta. Lo que dices y tu tiempo de estudio se guardan automáticamente en Mis registros.",
    game: "Juegos de inglés", gameSub: "Repetición divertida", book: "Libros web", bookSub: "Aprendizaje por niveles",
    video: "Clases nativas", videoSub: "Práctica de conversación real",
    ctaStart: "Empezar con juegos", ctaBook: "Ver libros", ctaInstall: "Descargar app",
    zoom: "Sobre las clases nativas",
  },
  webzine: {
    title: "Libros web",
    subtitle: "Busca los libros y encuentra el que va con tu nivel",
    searchPlaceholder: "Buscar por título, descripción o palabra clave",
    all: "Todo", sublevel: "Subnivel", category: "Categoría", sort: "Ordenar",
    sortDefault: "Predeterminado", sortTitle: "Título", sortNew: "Más recientes",
    loading: "Cargando libros...",
    loadFailTitle: "No se pudieron cargar los libros", loadFailBody: "Inténtalo de nuevo en un momento",
    retry: "Reintentar",
    emptyNone: "Aún no hay libros", emptyNoneBody: "Los libros aparecerán aquí cuando se añadan",
    emptySearch: "Sin resultados", emptySearchBody: "Prueba con otra palabra o filtro",
    views: "{n} visitas",
    accessPaid: "Pago", accessFree: "Gratis", accessSample: "Muestra", accessAssigned: "Asignado",
    badgeSample: "Muestra",
    btnFlip: "📖 Pasar las páginas", btnOpen: "Abrir libro", btnSite: "Ver en el sitio",
    btnSample: "Ver muestra", btnFullLocked: "Ver completo",
    lockedTitle: "La vista completa aún no está lista",
    coverAria: "Toca la portada para pasar las páginas",
    listenStudy: "Estudio de escucha",
    flipHint: "Toca la portada y el libro se abre",
    cat: { 단어: "Palabras", 독해: "Lectura", 문법: "Gramática", 문장: "Oraciones", 회화: "Conversación" },
  },
  flip: {
    coverBadge: "Portada", pageOf: "{cur} / {total}",
    prev: "Anterior", next: "Siguiente", listen: "Escuchar", listenAria: "Escuchar {text}",
    close: "Cerrar", meaning: "Significado", example: "Ejemplo", sentence: "Frase",
    startHint: "Pasa la portada para abrir la primera página",
    keyHint: "También puedes usar las teclas ← →",
    toastAudio: "Este navegador no puede reproducir voz",
    openFull: "Ver en pantalla completa",
    plateTitle: "Cómo estudiar",
    howTo1: "Toca una página o usa las teclas ← →",
    howTo2: "Toca 🔊 para escuchar la frase en inglés",
    howTo3: "Revisa el significado y el ejemplo",
    pagesLabel: "{n} páginas",
  },
  login: {
    title: "Iniciar sesión",
    subtitle: "Elige un rol y empieza al instante",
    hint: "Al elegir un rol entras con ese rol. La sesión se guarda en este navegador.",
    backHome: "Volver al inicio",
  },
};

const vi = {
  app: { install: "Tải ứng dụng", installShort: "Cài đặt", installTitle: "Cài làm ứng dụng trên màn hình chính" },
  nav: {
    about: "Giới thiệu", learning: "Học tập", community: "Cộng đồng", mypage: "Trang của tôi",
    aboutClick: "Giới thiệu YoungGo Click", learnSystem: "Hệ thống học tập", curriculum: "Lộ trình học",
    zoomGuide: "Hướng dẫn lớp Zoom", company: "Công ty",
    englishLearning: "Học tiếng Anh", gameLearning: "Học qua trò chơi", webzine: "Thư viện sách web",
    listeningTextbook: "🎧 Sách nghe và nói", myPdf: "📄 Nghe bằng ảnh/PDF của tôi",
    notice: "Thông báo", younggoTv: "YoungGo Click TV", ranking: "Bảng xếp hạng",
    myReport: "Kết quả học tập", diary: "Nhật ký", settings: "Cài đặt",
    dashboard: "Bảng điều khiển", report: "Báo cáo", users: "Người dùng", instructors: "Giáo viên",
    content: "Nội dung", stats: "Thống kê", adminMode: "Chế độ quản trị",
    admin: "Quản trị", instructor: "Giáo viên", parent: "Phụ huynh", learner: "Học viên",
    logout: "Đăng xuất", login: "Đăng nhập", signup: "Đăng ký",
    menuOpen: "Mở menu", comingSoon: "Sắp có", languageLabel: "Chọn ngôn ngữ",
  },
  hero: {
    badge: "Bắt đầu học tiếng Anh theo cách bạn muốn",
    titleA: "Nhìn tiếng Anh, ", titleBold: "nghe", titleB: ",",
    titleC: "và nói theo!",
    desc: "Xem sách giáo trình số, nghe đoạn âm thanh tiếng Anh được chuẩn bị cho từng trang và lặp lại từng câu. Câu bạn nói và thời gian học được ghi lại tự động trong Kết quả học tập.",
    game: "Trò chơi tiếng Anh", gameSub: "Lặp lại thú vị", book: "Sách web", bookSub: "Tự học theo cấp độ",
    video: "Lớp giáo viên bản ngữ", videoSub: "Luyện hội thoại thật",
    ctaStart: "Bắt đầu học qua trò chơi", ctaBook: "Xem sách tiếng Anh", ctaInstall: "Tải ứng dụng",
    zoom: "Tìm hiểu lớp giáo viên bản ngữ",
  },
  webzine: {
    title: "Thư viện sách web",
    subtitle: "Tìm sách tiếng Anh phù hợp với trình độ của bạn",
    searchPlaceholder: "Tìm theo tiêu đề, mô tả hoặc từ khóa",
    all: "Tất cả", sublevel: "Cấp độ nhỏ", category: "Phân loại", sort: "Sắp xếp",
    sortDefault: "Mặc định", sortTitle: "Theo tiêu đề", sortNew: "Mới nhất",
    loading: "Đang tải sách...",
    loadFailTitle: "Không tải được sách", loadFailBody: "Vui lòng thử lại sau giây lát",
    retry: "Thử lại",
    emptyNone: "Chưa có sách nào", emptyNoneBody: "Sách sẽ hiện ở đây khi được thêm",
    emptySearch: "Không có kết quả", emptySearchBody: "Hãy thử từ khóa hoặc bộ lọc khác",
    views: "{n} lượt xem",
    accessPaid: "Trả phí", accessFree: "Miễn phí", accessSample: "Bản mẫu", accessAssigned: "Chỉ định riêng",
    badgeSample: "Bản mẫu",
    btnFlip: "📖 Lật trang", btnOpen: "Mở sách", btnSite: "Xem trên trang",
    btnSample: "Xem bản mẫu", btnFullLocked: "Xem toàn bộ",
    lockedTitle: "Chức năng xem toàn bộ đang được chuẩn bị",
    coverAria: "Chạm vào bìa để lật trang",
    listenStudy: "Học nghe",
    flipHint: "Chạm vào bìa sách cũng mở được sách",
    cat: { 단어: "Từ vựng", 독해: "Đọc hiểu", 문법: "Ngữ pháp", 문장: "Câu", 회화: "Hội thoại" },
  },
  flip: {
    coverBadge: "Bìa", pageOf: "{cur} / {total}",
    prev: "Trang trước", next: "Trang sau", listen: "Nghe", listenAria: "Nghe {text}",
    close: "Đóng", meaning: "Nghĩa", example: "Ví dụ", sentence: "Câu tiếng Anh",
    startHint: "Lật bìa để mở trang đầu tiên",
    keyHint: "Cũng có thể dùng phím ← →",
    toastAudio: "Trình duyệt này không phát được giọng nói",
    openFull: "Xem toàn màn hình",
    plateTitle: "Cách học",
    howTo1: "Chạm trang hoặc dùng phím ← → để lật",
    howTo2: "Chạm 🔊 để nghe câu tiếng Anh",
    howTo3: "Xem cả nghĩa và câu ví dụ",
    pagesLabel: "{n} trang",
  },
  login: {
    title: "Đăng nhập",
    subtitle: "Chọn vai trò để bắt đầu ngay",
    hint: "Chọn vai trò sẽ đăng nhập với vai trò đó. Trạng thái đăng nhập được lưu trên trình duyệt này.",
    backHome: "Về trang chủ",
  },
};

const DICT = { ko, en, ja, zh, es, vi };

export function normalizeLang(code) {
  const raw = String(code || "").toLowerCase();
  const two = raw.slice(0, 2);
  if (DICT[two]) return two;
  if (two === "zh") return "zh";
  return "ko";
}

/** 저장된 언어 → 없으면 브라우저 언어 → 없으면 한국어 */
export function readStoredLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeLang(saved);
  } catch (e) {
    /* 저장소를 못 읽으면 브라우저 언어 사용 */
  }
  const nav = typeof navigator !== "undefined" ? navigator.language : "ko";
  return normalizeLang(nav === "ko-KR" ? "ko" : nav);
}

function lookup(lang, key) {
  const walk = (pack) =>
    String(key)
      .split(".")
      .reduce((acc, part) => (acc && typeof acc === "object" ? acc[part] : undefined), pack);
  const found = walk(DICT[lang]);
  if (typeof found === "string") return found;
  const fallback = walk(DICT.ko);
  return typeof fallback === "string" ? fallback : key;
}

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => readStoredLang());

  const setLang = useCallback((next) => {
    const value = normalizeLang(next);
    setLangState(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      /* 저장 실패는 화면 전환에 영향 없음 */
    }
  }, []);

  // 언어가 바뀌면 문서 언어·설치 안내 언어도 함께 맞춘다.
  useEffect(() => {
    const meta = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
    if (typeof document !== "undefined") document.documentElement.setAttribute("lang", meta.htmlLang);
    if (typeof window !== "undefined" && window.InstallUX?.setLang) {
      window.InstallUX.setLang(lang);
    }
  }, [lang]);

  const value = useMemo(() => {
    const t = (key, vars) => {
      let text = lookup(lang, key);
      if (vars && typeof text === "string") {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
        }
      }
      return text;
    };
    // 교재 분류(단어·독해·문법·문장·회화)는 데이터 값이라 표시할 때만 번역한다.
    const tCategory = (value) => {
      const map = DICT[lang]?.webzine?.cat;
      return (map && map[value]) || value;
    };
    const langMeta = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
    return { lang, langMeta, setLang, t, tCategory, languages: LANGUAGES, isKo: lang === "ko" };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Provider 없이 쓰여도 화면이 깨지지 않도록 한국어 기본값을 돌려준다.
    const t = (key, vars) => {
      let text = lookup("ko", key);
      if (vars) {
        for (const [k, v] of Object.entries(vars)) text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
      }
      return text;
    };
    return { lang: "ko", langMeta: LANGUAGES[0], setLang: () => {}, t, tCategory: (v) => v, languages: LANGUAGES, isKo: true };
  }
  return ctx;
}
