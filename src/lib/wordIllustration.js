/**
 * wordIllustration.js — 이미지 단어 맞추기용 그림(일러스트) 결정기
 *
 * 문제: 데이터베이스(GameContent)에서 온 단어에는 image_url 이 비어 있는 경우가 많아
 *      화면에 그림 대신 한글 단어만 큰 글씨로 나왔다. (그림 없이 글자만 → 게임이 성립하지 않음)
 *
 * 해결: 어떤 단어가 와도 반드시 "그림"이 나오게 한다.
 *   1) image_url 이 있으면 그 사진을 쓴다.
 *   2) 없으면 단어에 맞는 고해상도 이모지(컬러 그림)를 큰 일러스트 카드로 보여 준다.
 *   3) 이모지 사전에 없는 단어는 한국어 뜻으로 다시 찾고,
 *      그래도 없으면 뜻 계열(동사·추상개념 등)에 맞는 개념 그림을 쓴다. (글자만 나오는 일은 없음)
 */

/* ── 영어 단어 → 그림 ─────────────────────────────────────────────── */
const WORD_EMOJI = {
  /* 사람 */
  mother: '👩', mom: '👩', father: '👨', dad: '👨', sister: '👧', brother: '👦',
  family: '👨‍👩‍👧‍👦', parents: '👫', grandmother: '👵', grandfather: '👴', grandma: '👵', grandpa: '👴',
  baby: '👶', child: '🧒', kid: '🧒', boy: '👦', girl: '👧', man: '👨', woman: '👩', person: '🧑', people: '👥',
  friend: '🤝', friends: '👫', teacher: '👩‍🏫', student: '🧑‍🎓', doctor: '👨‍⚕️', nurse: '👩‍⚕️',
  police: '👮', 'police officer': '👮', firefighter: '👨‍🚒', cook: '👨‍🍳', chef: '👨‍🍳', farmer: '👨‍🌾',
  singer: '🎤', actor: '🎭', artist: '🎨', writer: '✍️', pilot: '👨‍✈️', driver: '🚗', worker: '👷',
  neighbor: '🏘️', customer: '🛒', guest: '🙋', king: '🤴', queen: '👸', prince: '🤴', princess: '👸',

  /* 동물 */
  cat: '🐱', dog: '🐶', puppy: '🐶', kitten: '🐱', bird: '🐦', fish: '🐟', rabbit: '🐰', bunny: '🐰',
  tiger: '🐯', lion: '🦁', elephant: '🐘', monkey: '🐵', horse: '🐴', cow: '🐮', pig: '🐷', bear: '🐻',
  fox: '🦊', wolf: '🐺', deer: '🦌', frog: '🐸', mouse: '🐭', rat: '🐀', sheep: '🐑', goat: '🐐',
  duck: '🦆', chicken: '🐔', hen: '🐔', rooster: '🐓', penguin: '🐧', owl: '🦉', eagle: '🦅', butterfly: '🦋',
  bee: '🐝', ant: '🐜', spider: '🕷️', snake: '🐍', turtle: '🐢', dolphin: '🐬', whale: '🐳', shark: '🦈',
  octopus: '🐙', crab: '🦀', dinosaur: '🦕', dragon: '🐲', unicorn: '🦄', pet: '🐾', animal: '🐾', zoo: '🦓',

  /* 음식 */
  apple: '🍎', banana: '🍌', orange: '🍊', grape: '🍇', strawberry: '🍓', watermelon: '🍉', lemon: '🍋',
  peach: '🍑', pear: '🍐', pineapple: '🍍', cherry: '🍒', tomato: '🍅', potato: '🥔', carrot: '🥕',
  onion: '🧅', corn: '🌽', mushroom: '🍄', broccoli: '🥦', cucumber: '🥒', pepper: '🫑', garlic: '🧄',
  food: '🍽️', meal: '🍽️', breakfast: '🍳', lunch: '🍱', dinner: '🍽️', 'lunch box': '🍱', snack: '🍿',
  milk: '🥛', water: '💧', juice: '🧃', coffee: '☕', tea: '🍵', soda: '🥤', drink: '🥤', beer: '🍺', wine: '🍷',
  bread: '🍞', rice: '🍚', egg: '🥚', cake: '🎂', cookie: '🍪', candy: '🍬', chocolate: '🍫', 'ice cream': '🍦',
  pizza: '🍕', burger: '🍔', hamburger: '🍔', sandwich: '🥪', 'hot dog': '🌭', fries: '🍟', noodle: '🍜', noodles: '🍜',
  ramen: '🍜', soup: '🥣', salad: '🥗', cheese: '🧀', butter: '🧈', honey: '🍯', salt: '🧂', sugar: '🍬',
  meat: '🥩', beef: '🥩', pork: '🥓', bacon: '🥓', sausage: '🌭', kimchi: '🥬', sushi: '🍣', tteokbokki: '🌶️',
  fork: '🍴', spoon: '🥄', knife: '🔪', chopsticks: '🥢', plate: '🍽️', bowl: '🥣', cup: '🥤', glass: '🥛',
  menu: '📋', restaurant: '🍴', kitchen: '🍳',

  /* 자연 */
  sun: '☀️', moon: '🌙', star: '⭐', sky: '🌌', cloud: '☁️', rain: '🌧️', snow: '❄️', wind: '💨',
  storm: '⛈️', thunder: '⚡', lightning: '⚡', rainbow: '🌈', fog: '🌫️', weather: '🌤️', season: '🍂',
  spring: '🌷', summer: '🏖️', autumn: '🍁', fall: '🍁', winter: '⛄',
  tree: '🌳', flower: '🌸', rose: '🌹', grass: '🌿', leaf: '🍃', leaves: '🍃', plant: '🪴', seed: '🌱',
  mountain: '⛰️', sea: '🌊', ocean: '🌊', river: '🏞️', lake: '🏞️', beach: '🏖️', island: '🏝️', forest: '🌲',
  fire: '🔥', 'water drop': '💧', earth: '🌍', world: '🌍', globe: '🌍', ground: '🟫', rock: '🪨', sand: '🏖️',
  morning: '🌅', noon: '🕛', evening: '🌆', night: '🌃', sunset: '🌇', sunrise: '🌄', day: '📅', week: '📅',

  /* 집·생활 */
  house: '🏠', home: '🏠', room: '🛏️', bedroom: '🛏️', bathroom: '🛁', 'living room': '🛋️', 'kitchen room': '🍳',
  door: '🚪', window: '🪟', chair: '🪑', table: '🍽️', desk: '🖥️', bed: '🛏️', sofa: '🛋️', lamp: '💡',
  clock: '🕐', watch: '⌚', calendar: '📅', key: '🔑', lock: '🔒', mirror: '🪞', candle: '🕯️', box: '📦',
  bag: '👜', backpack: '🎒', umbrella: '☂️', glasses: '👓', hat: '👒', cap: '🧢', shoes: '👟', socks: '🧦',
  coat: '🧥', jacket: '🧥', shirt: '👕', pants: '👖', dress: '👗', skirt: '👗', gloves: '🧤', scarf: '🧣',
  clothes: '👕', towel: '🧻', soap: '🧼', toothbrush: '🪥', toothpaste: '🦷', shower: '🚿',
  trash: '🗑️', broom: '🧹', basket: '🧺', money: '💰', wallet: '👛', card: '💳', coin: '🪙', gift: '🎁',
  letter: '✉️', mail: '📬', stamp: '📮', newspaper: '📰', magazine: '📓', diary: '📔',

  /* 도시·장소 */
  school: '🏫', classroom: '🏫', library: '📚', hospital: '🏥', pharmacy: '💊', bank: '🏦', church: '⛪',
  hotel: '🏨', store: '🏪', shop: '🏪', market: '🛒', supermarket: '🛒', mall: '🛍️', park: '🏞️', 'zoo park': '🦓',
  museum: '🏛️', cinema: '🎬', movie: '🎬', theater: '🎭', stadium: '🏟️', gym: '🏋️', café: '☕', cafe: '☕',
  bakery: '🥐', airport: '✈️', station: '🚉', 'bus stop': '🚏', office: '🏢', factory: '🏭', farm: '🚜',
  city: '🏙️', town: '🏘️', village: '🏘️', street: '🛣️', road: '🛣️', building: '🏢', bridge: '🌉',
  country: '🌏', travel: '✈️', map: '🗺️', address: '📍', place: '📍', here: '📍',

  /* 교통 */
  car: '🚗', bus: '🚌', train: '🚆', subway: '🚇', bike: '🚲', bicycle: '🚲', motorcycle: '🏍️',
  plane: '✈️', airplane: '✈️', ship: '🚢', boat: '⛵', taxi: '🚕', truck: '🚚', ambulance: '🚑',
  helicopter: '🚁', rocket: '🚀', traffic: '🚦', ticket: '🎫',

  /* 몸·건강 */
  hand: '✋', eye: '👁️', ear: '👂', nose: '👃', mouth: '👄', tooth: '🦷', hair: '💇', face: '🙂',
  head: '🗣️', arm: '💪', leg: '🦵', foot: '🦶', finger: '👆', heart: '❤️', body: '🧍', skin: '🖐️',
  sick: '🤒', medicine: '💊', health: '💚', exercise: '🏃', sleep: '😴', dream: '💭', wash: '🧼',

  /* 감정·성격 */
  love: '❤️', happy: '😊', sad: '😢', angry: '😠', smile: '😄', cry: '😭', laugh: '😂', surprised: '😲',
  scared: '😨', afraid: '😨', tired: '😩', hungry: '🍽️', thirsty: '🥤', excited: '🤩', bored: '🥱',
  shy: '😳', proud: '😌', nervous: '😬', kind: '💗', brave: '🦁', smart: '🧠', funny: '😆', quiet: '🤫',
  busy: '🏃', friendly: '😊', honest: '🤝', lazy: '🛌', strong: '💪', weak: '🥀', beautiful: '✨',
  pretty: '🌸', cute: '🥰', ugly: '👹', clean: '🧼', dirty: '🧦', rich: '💰', poor: '🥺', important: '❗',
  easy: '😌', difficult: '😰', hard: '😰', simple: '✅', dangerous: '⚠️', safe: '🛡️', free: '🕊️', special: '🌟',

  /* 색 */
  red: '🔴', blue: '🔵', green: '🟢', yellow: '🟡', black: '⚫', white: '⚪', pink: '🩷',
  purple: '🟣', brown: '🟤', gray: '🩶', grey: '🩶', gold: '🏅', silver: '🥈', color: '🎨',

  /* 숫자·모양 */
  one: '1️⃣', two: '2️⃣', three: '3️⃣', four: '4️⃣', five: '5️⃣', six: '6️⃣', seven: '7️⃣', eight: '8️⃣',
  nine: '9️⃣', ten: '🔟', circle: '⭕', square: '⬛', triangle: '🔺', line: '📏', point: '🔹', size: '📐',

  /* 학교·학습 */
  book: '📚', books: '📚', notebook: '📓', pencil: '✏️', pen: '🖊️', eraser: '🧽', ruler: '📏', scissors: '✂️',
  glue: '🧴', crayon: '🖍️', paper: '📄', homework: '📝', test: '📝', exam: '📝', quiz: '❓', question: '❓',
  answer: '✅', study: '📖', learn: '📈', teach: '👩‍🏫', class: '🏫', lesson: '📖', subject: '📚',
  math: '📐', science: '🔬', music: '🎵', art: '🎨', history: '📜', english: '🔤', korean: '🇰🇷',
  language: '🗣️', word: '🔤', sentence: '📝', grammar: '📐', pronunciation: '🗣️', meaning: '💡',
  computer: '💻', phone: '📱', internet: '🌐', email: '📧', screen: '🖥️', keyboard: '⌨️', camera: '📷',
  photo: '📷', picture: '🖼️', video: '🎬', television: '📺', radio: '📻', robot: '🤖', game: '🎮',

  /* 스포츠·취미 */
  sport: '⚽', soccer: '⚽', football: '🏈', baseball: '⚾', basketball: '🏀', tennis: '🎾', volleyball: '🏐',
  golf: '⛳', swim: '🏊', run: '🏃', walk: '🚶', jump: '🤸', dance: '💃', sing: '🎤', play: '🎯',
  'movie night': '🍿', picnic: '🧺', camping: '🏕️', fishing: '🎣', hiking: '🥾', ski: '🎿', skate: '⛸️',
  chess: '♟️', puzzle: '🧩', balloon: '🎈', party: '🎉', birthday: '🎂', holiday: '🎊', festival: '🎪',
  'gift box': '🎁', toy: '🧸', doll: '🪆', kite: '🪁', drum: '🥁', guitar: '🎸', piano: '🎹', violin: '🎻',
  paint: '🎨', draw: '✏️', read: '📖', write: '✍️', cook: '🍳', bake: '🥖', garden: '🌱',

  /* 동작 */
  eat: '🍴', 'drink juice': '🥤', go: '➡️', come: '⬅️', sit: '🪑', stand: '🧍', open: '🔓', close: '🔒',
  buy: '🛒', pay: '💳', sell: '🏷️', help: '🤝', meet: '👋', listen: '👂', speak: '🗣️', talk: '💬',
  ask: '🙋', 'answer call': '📞', call: '📞', wait: '⏳', work: '💼', rest: '🛌', wake: '⏰', 'wash hands': '🧼',
  brush: '🪥', 'clean up': '🧹', carry: '🎒', push: '👉', pull: '👈', throw: '🤾', catch: '🤲', hold: '🤲',
  give: '🎁', take: '🤲', find: '🔍', lose: '🌀', win: '🏆', try: '💪', start: '🚀', finish: '🏁',
  think: '🤔', know: '💡', remember: '🧠', forget: '💭', choose: '🤷', decide: '✅', hurry: '🏃',
  drive: '🚗', ride: '🚲', fly: '✈️', climb: '🧗', cross: '🚸', enter: '🚪', exit: '🚪', visit: '🏠',

  /* 시간·기타 */
  time: '⏰', hour: '🕐', minute: '⏱️', today: '📅', tomorrow: '📆', yesterday: '📆', early: '🌅', late: '🌙',
  first: '🥇', second: '🥈', third: '🥉', last: '🔚', next: '⏭️', again: '🔁', always: '♾️', never: '🚫',
  big: '🐘', small: '🐜', tall: '📏', short: '📏', long: '📏', wide: '↔️', fast: '⚡', slow: '🐢',
  hot: '🔥', cold: '🧊', warm: '🌤️', cool: '😎', new: '✨', old: '🏺', young: '🌱', fresh: '🥬',
  good: '👍', bad: '👎', best: '🏆', more: '➕', less: '➖', many: '🔢', few: '🔢', all: '💯', some: '🤏',
  'money bag': '💰', job: '💼', hobby: '🎨', plan: '📋', idea: '💡', problem: '❓', mistake: '❌', rule: '📏',
  story: '📖', news: '📰', song: '🎵', sound: '🔊', voice: '🗣️', light: '💡', dark: '🌑', shadow: '🌫️',

  /* 추상 개념 (그래도 그림은 나오게) */
  experience: '🎯', education: '🎓', environment: '🌍', technology: '💻', government: '🏛️',
  situation: '📋', relationship: '🤝', opportunity: '🚀', communicate: '💬', knowledge: '🧠',
  adventure: '🗺️', challenge: '🏆', creative: '🎨', confident: '💪', ability: '💪', activity: '🏃',
  advice: '💬', agreement: '🤝', attention: '👀', balance: '⚖️', benefit: '🎁', condition: '📋',
  culture: '🎭', decision: '✅', effort: '🔥', energy: '⚡', future: '🔮', journey: '🧭', method: '🛠️',
  progress: '📈', purpose: '🎯', tradition: '🏮', freedom: '🕊️', harmony: '🎵', imagine: '💭',
  generous: '🤝', personal: '🙋', opinion: '💭', reason: '🧠', result: '📊', success: '🏆', failure: '💥',
  courage: '🦁', peace: '🕊️', war: '⚔️', justice: '⚖️', truth: '🔍', hope: '🌅', fear: '😨', luck: '🍀',
  memory: '🧠', feeling: '💗', habit: '🔁', choice: '🔀', chance: '🎲', danger: '⚠️', power: '💪',
  nature: '🌿', society: '👥', community: '🏘️', industry: '🏭', company: '🏢', economy: '💹',
  'science lab': '🔬', research: '🔬', theory: '📚', evidence: '🔍', analysis: '📊', strategy: '♟️',
  innovation: '💡', priority: '🥇', mechanism: '⚙️', framework: '🏗️', infrastructure: '🏗️',
  phenomenon: '🌈', perspective: '🔭', consequence: '➡️', significance: '📊', sustainable: '♻️',
  controversy: '⚖️', assumption: '💭', authority: '🏛️', capability: '🧩', constraint: '⛓️',
  criterion: '📏', dimension: '📐', emphasis: '❗', implication: '🔍', initiative: '🚀',
  interpretation: '📖', proportion: '📊', alternative: '🔀', unprecedented: '🆕', sophisticated: '🔬',
  comprehensive: '📚', hypothesis: '💡', inference: '🔍', paradox: '🔄', rhetoric: '📜', skeptical: '🤔',
  abstract: '🌀', arbitrary: '🎲', cognitive: '🧠', dilemma: '⚖️', empirical: '🔬', ambiguous: '❓',
  contemporary: '🏙️', deliberate: '🎯', elaborate: '🔬', fundamental: '🏗️', inevitable: '⚠️',
  magnificent: '🌅', notorious: '😈', overwhelming: '🌊',
};

/* ── 한국어 뜻 → 그림 (영어 단어가 사전에 없을 때) ────────────────── */
const KO_EMOJI = {
  사과: '🍎', 바나나: '🍌', 고양이: '🐱', 강아지: '🐶', 개: '🐶', 태양: '☀️', 달: '🌙', 별: '⭐',
  물: '💧', 불: '🔥', 나무: '🌳', 꽃: '🌸', 물고기: '🐟', 새: '🐦', 책: '📚', 집: '🏠', 자동차: '🚗',
  버스: '🚌', 전화: '📱', 펜: '🖊️', 시계: '🕐', 비: '🌧️', 눈: '❄️', 빵: '🍞', 우유: '🥛', 달걀: '🥚',
  계란: '🥚', 밥: '🍚', 손: '✋', 심장: '❤️', 미소: '😊', 오렌지: '🍊', 포도: '🍇', 딸기: '🍓',
  케이크: '🎂', 주스: '🧃', 컵: '🥤', 숟가락: '🥄', 탁자: '🍽️', 의자: '🪑', 문: '🚪', 창문: '🪟',
  모자: '👒', 신발: '👟', 코트: '🧥', 공: '⚽', 장난감: '🧸', 공원: '🏞️', 가게: '🏪', 병원: '🏥',
  강: '🏞️', 학교: '🏫', 친구: '🤝', 가족: '👨‍👩‍👧‍👦', 아버지: '👨', 어머니: '👩', 형: '👦', 누나: '👧',
  동생: '🧒', 선생님: '👩‍🏫', 학생: '🧑‍🎓', 의사: '👨‍⚕️', 경찰: '👮', 요리사: '👨‍🍳', 음식: '🍽️',
  아침: '🌅', 저녁: '🌆', 밤: '🌃', 시간: '⏰', 돈: '💰', 지갑: '👛', 선물: '🎁', 편지: '✉️',
  구름: '☁️', 산: '⛰️', 바다: '🌊', 숲: '🌲', 하늘: '🌌', 무지개: '🌈', 겨울: '⛄', 여름: '🏖️',
  봄: '🌷', 가을: '🍁', 비행기: '✈️', 기차: '🚆', 자전거: '🚲', 배: '🚢', 지하철: '🚇', 택시: '🚕',
  컴퓨터: '💻', 노트북: '💻', 카메라: '📷', 사진: '🖼️', 영화: '🎬', 음악: '🎵', 노래: '🎵', 게임: '🎮',
  운동: '🏃', 축구: '⚽', 농구: '🏀', 야구: '⚾', 수영: '🏊', 춤: '💃', 여행: '🧭', 지도: '🗺️',
  사랑: '❤️', 행복: '😊', 슬픔: '😢', 화남: '😠', 피곤: '😩', 배고픔: '🍽️', 용기: '🦁', 희망: '🌅',
  꿈: '💭', 생각: '🤔', 지식: '🧠', 교육: '🎓', 환경: '🌍', 기술: '💻', 정부: '🏛️', 기회: '🚀',
  도전: '🏆', 미래: '🔮', 건강: '💚', 언어: '🗣️', 문화: '🎭', 전통: '🏮', 방법: '🛠️', 목적: '🎯',
  결과: '📊', 현상: '🌈', 관점: '🔭', 전략: '♟️', 혁신: '💡', 가설: '💡', 추론: '🔍', 역설: '🔄',
  기준: '📏', 비율: '📊', 대안: '🔀', 권위: '🏛️', 역량: '🧩', 제약: '⛓️', 차원: '📐', 강조: '❗',
  체계: '🏗️', 함의: '🔍', 주도권: '🚀', 해석: '📖', 작동: '⚙️', 우선순위: '🥇', 모험: '🗺️',
  조언: '💬', 동의: '🤝', 주의: '👀', 균형: '⚖️', 이익: '🎁', 상태: '📋', 결정: '✅', 노력: '🔥',
  에너지: '⚡', 여정: '🧭', 진전: '📈', 아름다운: '✨', 중요한: '❗', 어려운: '😰', 가능한: '💡',
  음악회: '🎼', 박물관: '🏛️', 도서관: '📚', 시장: '🛒', 마트: '🛒', 카페: '☕', 식당: '🍴',
  공항: '✈️', 역: '🚉', 정류장: '🚏', 은행: '🏦', 약국: '💊', 교회: '⛪', 호텔: '🏨', 회사: '🏢',
  사무실: '🏢', 공장: '🏭', 농장: '🚜', 다리: '🌉', 길: '🛣️', 도시: '🏙️', 시골: '🏘️', 나라: '🌏',
};

/* ── 마지막 안전망: 뜻 계열별 개념 그림 ─────────────────────────── */
const FALLBACK_BY_HINT = [
  { re: /(tion|sion|ment|ness|ity|ance|ence)$/i, emoji: '🧠' }, // 추상 개념
  { re: /(ing)$/i, emoji: '🏃' },                                // 동작
  { re: /(ed)$/i, emoji: '✅' },                                 // 끝난 동작
  { re: /(ous|ful|able|ible|ive|al|ic)$/i, emoji: '✨' },        // 형용사
  { re: /(ly)$/i, emoji: '💨' },                                 // 부사
  { re: /(er|or|ist)$/i, emoji: '🧑' },                          // 사람
];
const FALLBACK_ICONS = ['🖼️', '✨', '🌟', '💡', '🎯', '📌', '🧩', '🔎', '🌱', '🎨'];

/** 단어를 소문자·복수/시제 변화 없는 기본형 후보들로 만든다 */
function candidates(word) {
  const raw = String(word || '').toLowerCase().trim().replace(/\s+/g, ' ');
  if (!raw) return [];
  const out = [raw];
  // 관사·소유격 제거
  const stripped = raw.replace(/^(a|an|the|my|your|his|her|their|our|its)\s+/, '');
  if (stripped !== raw) out.push(stripped);
  for (const base of [...out]) {
    if (base.endsWith('ies') && base.length > 4) out.push(`${base.slice(0, -3)}y`);
    if (base.endsWith('es') && base.length > 3) out.push(base.slice(0, -2));
    if (base.endsWith('s') && base.length > 3) out.push(base.slice(0, -1));
    if (base.endsWith('ing') && base.length > 5) {
      out.push(base.slice(0, -3));
      out.push(`${base.slice(0, -3)}e`);
      if (base.length > 6 && base[base.length - 4] === base[base.length - 5]) out.push(base.slice(0, -4));
    }
    if (base.endsWith('ed') && base.length > 4) {
      out.push(base.slice(0, -2));
      out.push(base.slice(0, -1));
      if (base.length > 5 && base[base.length - 3] === base[base.length - 4]) out.push(base.slice(0, -3));
    }
  }
  return [...new Set(out)];
}

/** 단어 → 이모지(그림). 항상 무언가를 돌려준다. */
export function emojiFor(word, ko = '') {
  const cands = candidates(word);
  for (const c of cands) {
    if (WORD_EMOJI[c]) return WORD_EMOJI[c];
  }
  // 두 단어 이상 구("wake up")은 낱말 단위로도 찾는다
  for (const c of cands) {
    for (const token of c.split(' ')) {
      if (token.length >= 3 && WORD_EMOJI[token]) return WORD_EMOJI[token];
    }
  }
  const koText = String(ko || '').trim();
  if (koText) {
    if (KO_EMOJI[koText]) return KO_EMOJI[koText];
    for (const [key, emoji] of Object.entries(KO_EMOJI)) {
      if (koText.includes(key) || key.includes(koText)) return emoji;
    }
  }
  for (const { re, emoji } of FALLBACK_BY_HINT) {
    if (re.test(String(word || '').trim())) return emoji;
  }
  // 해시로 고르되 같은 단어는 항상 같은 그림이 나오게 한다
  const seedText = String(word || ko || '?');
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) hash = (hash * 31 + seedText.charCodeAt(i)) % 9973;
  return FALLBACK_ICONS[hash % FALLBACK_ICONS.length];
}

/** 그림 카드 배경(단어마다 같은 색) */
const THEMES = [
  { bg: 'linear-gradient(150deg,#e0f2fe 0%,#bfdbfe 55%,#c7d2fe 100%)', ring: '#60a5fa' },
  { bg: 'linear-gradient(150deg,#dcfce7 0%,#bbf7d0 55%,#a7f3d0 100%)', ring: '#34d399' },
  { bg: 'linear-gradient(150deg,#fef3c7 0%,#fde68a 55%,#fcd34d 100%)', ring: '#f59e0b' },
  { bg: 'linear-gradient(150deg,#ffe4e6 0%,#fecdd3 55%,#fbcfe8 100%)', ring: '#fb7185' },
  { bg: 'linear-gradient(150deg,#ede9fe 0%,#ddd6fe 55%,#c4b5fd 100%)', ring: '#8b5cf6' },
  { bg: 'linear-gradient(150deg,#ccfbf1 0%,#99f6e4 55%,#a5f3fc 100%)', ring: '#14b8a6' },
];

export function themeFor(word) {
  const text = String(word || '?');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 33 + text.charCodeAt(i)) % 100003;
  return THEMES[hash % THEMES.length];
}

/** 이모지가 들어 있는지 (사진 대신 그림을 그릴지 판단) */
export function hasEmoji(word, ko = '') {
  const e = emojiFor(word, ko);
  return Boolean(e);
}
