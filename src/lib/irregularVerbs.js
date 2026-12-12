// 불규칙 동사 과거형 사전 — 기본형: [유효한 과거형 배열]
// 다수 정답 허용 동사는 배열로 명시 (예: learn → ["learned", "learnt"])
export const IRREGULAR_PAST = {
  arise: ["arose"], awake: ["awoke", "awaked"], be: ["was", "were"], bear: ["bore"], beat: ["beat"],
  become: ["became"], begin: ["began"], bend: ["bent"], bet: ["bet"], bind: ["bound"], bite: ["bit"],
  bleed: ["bled"], blow: ["blew"], break: ["broke"], breed: ["bred"], bring: ["brought"],
  broadcast: ["broadcast"], build: ["built"], burn: ["burned", "burnt"], burst: ["burst"], buy: ["bought"],
  can: ["could"], cast: ["cast"], catch: ["caught"], choose: ["chose"], come: ["came"],
  cost: ["cost"], creep: ["crept"], cut: ["cut"], deal: ["dealt"], dig: ["dug"],
  do: ["did"], draw: ["drew"], dream: ["dreamed", "dreamt"], drink: ["drank"], drive: ["drove"],
  dwell: ["dwelt"], eat: ["ate"], fall: ["fell"], feed: ["fed"], feel: ["felt"],
  fight: ["fought"], find: ["found"], flee: ["fled"], fling: ["flung"], fly: ["flew"],
  forbid: ["forbade"], forget: ["forgot"], forgive: ["forgave"], freeze: ["froze"], get: ["got"],
  give: ["gave"], go: ["went"], grind: ["ground"], grow: ["grew"], hang: ["hung", "hanged"],
  have: ["had"], hear: ["heard"], hide: ["hid"], hit: ["hit"], hold: ["held"],
  hurt: ["hurt"], keep: ["kept"], kneel: ["knelt"], knit: ["knit", "knitted"], know: ["knew"],
  lay: ["laid"], lead: ["led"], lean: ["leaned", "leant"], leap: ["leaped", "leapt"],
  learn: ["learned", "learnt"], leave: ["left"], lend: ["lent"], let: ["let"], lie: ["lay"],
  light: ["lit"], lose: ["lost"], make: ["made"], may: ["might"], mean: ["meant"],
  meet: ["met"], mow: ["mowed"], pay: ["paid"], prove: ["proved"], put: ["put"],
  quit: ["quit"], read: ["read"], rid: ["rid"], ring: ["rang"], rise: ["rose"],
  run: ["ran"], saw: ["sawed"], say: ["said"], see: ["saw"], seek: ["sought"],
  sell: ["sold"], send: ["sent"], set: ["set"], sew: ["sewed"], shake: ["shook"],
  shear: ["sheared"], shed: ["shed"], shine: ["shone"], shoot: ["shot"], show: ["showed"],
  shrink: ["shrank", "shrunk"], shut: ["shut"], sing: ["sang"], sink: ["sank", "sunk"], sit: ["sat"],
  sleep: ["slept"], slide: ["slid"], sling: ["slung"], slink: ["slunk"], slit: ["slit"],
  smell: ["smelled", "smelt"], sow: ["sowed"], speak: ["spoke"], speed: ["sped"],
  spell: ["spelled", "spelt"], spend: ["spent"], spill: ["spilled", "spilt"], spin: ["spun"],
  spit: ["spat"], split: ["split"], spread: ["spread"], spring: ["sprang", "sprung"], stand: ["stood"],
  steal: ["stole"], stick: ["stuck"], sting: ["stung"], stink: ["stank", "stunk"], stride: ["strode"],
  strike: ["struck"], string: ["strung"], strive: ["strove"], swear: ["swore"], sweep: ["swept"],
  swell: ["swelled"], swim: ["swam"], swing: ["swung"], take: ["took"], teach: ["taught"],
  tear: ["tore"], tell: ["told"], think: ["thought"], throw: ["threw"], tread: ["trod"],
  understand: ["understood"], wake: ["woke", "waked"], wear: ["wore"], weave: ["wove"],
  weep: ["wept"], wet: ["wet", "wetted"], win: ["won"], wind: ["wound"], withdraw: ["withdrew"],
  write: ["wrote"],
  // 이중 철자 허용 동사 (미국/영국)
  cancel: ["canceled", "cancelled"], counsel: ["counseled", "counselled"],
  marvel: ["marveled", "marvelled"], model: ["modeled", "modelled"],
  label: ["labeled", "labelled"], travel: ["traveled", "travelled"],
  level: ["leveled", "levelled"], signal: ["signaled", "signalled"],
  quarrel: ["quarreled", "quarrelled"], worship: ["worshiped", "worshipped"],
  kidnap: ["kidnaped", "kidnapped"], fulfill: ["fulfilled", "fulfilled"],
  enroll: ["enrolled", "enrolled"], scroll: ["scrolled", "scrolled"],
  // 과거형이 기본형과 동일한 동사
  fit: ["fit", "fitted"], quit: ["quit", "quitted"], wet: ["wet", "wetted"],
  rid: ["rid", "ridded"], shed: ["shed", "shedded"], spread: ["spread", "spreaded"],
};

// 자음 굴림(consonant doubling)이 필요한 규칙 동사 목록
export const DOUBLED_CONSONANT_VERBS = [
  "stop", "plan", "drop", "clap", "slip", "grab", "prefer", "refer", "occur", "commit",
  "admit", "control", "patrol", "cancel", "model", "travel", "label", "level", "signal",
  "quarrel", "worship", "kidnap", "rob", "nod", "beg", "drag", "trim", "regret", "forget",
  "permit", "transmit", "remit", "summit", "combat", "stir", "star", "bar", "fit", "spot",
  "tap", "wrap", "chat", "jog", "mob", "pop", "sob", "log", "cram", "drag", "flag", "lag",
  "rim", "skim", "spin", "stir", "tan", "wan", "rag", "hum", "pin", "bin", "sin", "win",
  "transfer", "refer", "prefer", "occur", "commit", "admit", "submit", "permit",
  "compel", "repel", "excel", "equal", "initial", "reveal", "conceal",
];

// 한국어 뜻이 같은 동사의 다의어 가능성이 높은 경우 (검수 시 주의)
export const POLYSEMY_KOREAN = [
  "걸다", "달다", "말다", "바라다", "붙다", "치다", "뜨다", "들다", "타다", "걷다",
  "돌리다", "붙이다", "달리다", "맡다", "바치다", "살다", "서다", "쓰다", "타다",
];