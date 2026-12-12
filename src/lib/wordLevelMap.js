/**
 * 5단계 단어 난이도 분류 맵 (빈도·친숙도 기반, 페이지 무관)
 * 관리자 테스트 모드에서만 사용 — 기존 1,528개 초안 수정 없이 메모리에서만 레벨 계산
 *
 * word_level: 1(왕초보) ~ 5(도전)
 * question_level: word_level + 게임별 조건부 보정 (1~5)
 */

// ═══════════════════════════════════════════
// 1. word_level 맵 (191개 고유 동사)
// ═══════════════════════════════════════════
export const WORD_LEVEL_MAP = {
  // Lv.1 (왕초보) — 18개: 초등 3-4학년, 3-5글자, 구체적 신체 동작
  'go':1,'come':1,'eat':1,'drink':1,'sleep':1,'sit':1,'stand':1,'walk':1,'run':1,
  'read':1,'write':1,'make':1,'ask':1,'open':1,'close':1,'play':1,'wash':1,'wait':1,
  // Lv.2 (초급) — 34개: 초등 5-6학년, 친숙한 일상 동사 (think, know 포함)
  'help':2,'want':2,'need':2,'call':2,'watch':2,'talk':2,'buy':2,'pay':2,'cook':2,
  'meet':2,'study':2,'listen':2,'speak':2,'answer':2,'learn':2,'rest':2,'visit':2,
  'use':2,'bring':2,'show':2,'choose':2,'arrive':2,'brush':2,'shower':2,'wake up':2,
  'get dressed':2,'taste':2,'cut':2,'mix':2,'find':2,'lose':2,'think':2,'know':2,'clean':2,
  // Lv.3 (초중급) — 43개: 중학 1-2학년, 일상 확장, 감정/디지털/요리
  'fix':3,'remember':3,'forget':3,'fry':3,'boil':3,'finish':3,'share':3,'prepare':3,
  'serve':3,'order':3,'wipe':3,'sweep':3,'fold':3,'dry':3,'iron':3,'sell':3,'spend':3,
  'return':3,'save':3,'upload':3,'search':3,'receive':3,'send':3,'text':3,'cry':3,
  'laugh':3,'smile':3,'relax':3,'worry':3,'invite':3,'thank':3,'hug':3,'join':3,
  'celebrate':3,'land':3,'check in':3,'board':3,'pack':3,'cough':3,'sneeze':3,'stretch':3,
  'exercise':3,'recover':3,
  // Lv.4 (중급) — 54개: 중3~고등, 추상적, 복합동사, 형식적
  'explore':4,'repeat':4,'agree':4,'refuse':4,'suggest':4,'explain':4,'feed':4,'hang':4,
  'lock':4,'carry':4,'unlock':4,'bake':4,'peel':4,'pour':4,'add':4,'heat':4,'try on':4,
  'wear':4,'fit':4,'exchange':4,'refund':4,'copy':4,'underline':4,'correct':4,'practice':4,
  'solve':4,'park':4,'depart':4,'transfer':4,'stop':4,'miss':4,'organize':4,'sign':4,
  'report':4,'schedule':4,'print':4,'promise':4,'forgive':4,'trust':4,'encourage':4,
  'respect':4,'protect':4,'avoid':4,'check':4,'turn on':4,'pick up':4,'put down':4,
  'turn off':4,'plug in':4,'reply':4,'introduce':4,'understand':4,'begin':4,'continue':4,
  // Lv.5 (도전) — 42개: 고급/성인, 형식적·학술적, 추상 개념
  'charge':5,'connect':5,'click':5,'delete':5,'install':5,'borrow':5,'lend':5,'deliver':5,
  'cancel':5,'climb':5,'enter':5,'exit':5,'cross':5,'reach':5,'breathe':5,'heal':5,
  'replace':5,'repair':5,'unpack':5,'book':5,'support':5,'plan':5,'improve':5,'succeed':5,
  'decide':5,'prefer':5,'water':5,'plant':5,'decorate':5,'recycle':5,'stir':5,'drop':5,
  'push':5,'pull':5,'lift':5,'describe':5,'mention':5,'recommend':5,'handle':5,'warn':5,
  'prevent':5,'remain':5,
};

// ═══════════════════════════════════════════
// 2. 불규칙 동사 세트 (과거형이 -ed 패턴이 아닌 것)
// ═══════════════════════════════════════════
export const IRREGULAR_VERBS = new Set([
  // Lv.1: 11개
  'go','come','eat','drink','sleep','sit','stand','run','read','write','make',
  // Lv.2: 11개 (get dressed 추가 — get→got 불규칙)
  'wake up','speak','meet','buy','pay','choose','bring','cut','think','know','get dressed',
  // Lv.3: 7개
  'sweep','sell','spend','send','lose','find','forget',
  // Lv.4: 7개
  'hang','wear','fit','forgive','understand','begin','put down',
  // Lv.5: 1개
  'lend',
]);

// ═══════════════════════════════════════════
// 3. past → base 동사 역매핑 (191개 + get dressed 보완)
// ═══════════════════════════════════════════
export const PAST_TO_BASE = {
  // Lv.1
  'went':'go','came':'come','ate':'eat','drank':'drink','slept':'sleep',
  'sat':'sit','stood':'stand','walked':'walk','ran':'run','read':'read',
  'wrote':'write','made':'make','asked':'ask','opened':'open','closed':'close',
  'played':'play','washed':'wash','waited':'wait',
  // Lv.2
  'helped':'help','wanted':'want','needed':'need','called':'call','watched':'watch',
  'talked':'talk','bought':'buy','paid':'pay','cooked':'cook','met':'meet',
  'studied':'study','listened':'listen','spoke':'speak','answered':'answer',
  'learned':'learn','rested':'rest','visited':'visit','used':'use','brought':'bring',
  'showed':'show','chose':'choose','arrived':'arrive','brushed':'brush','showered':'shower',
  'woke up':'wake up','got dressed':'get dressed','tasted':'taste','cut':'cut',
  'mixed':'mix','found':'find','lost':'lose','thought':'think','knew':'know','cleaned':'clean',
  // Lv.3
  'fixed':'fix','remembered':'remember','forgot':'forget','fried':'fry','boiled':'boil',
  'finished':'finish','shared':'share','prepared':'prepare','served':'serve','ordered':'order',
  'wiped':'wipe','swept':'sweep','folded':'fold','dried':'dry','ironed':'iron',
  'sold':'sell','spent':'spend','returned':'return','saved':'save','uploaded':'upload',
  'searched':'search','received':'receive','sent':'send','texted':'text','cried':'cry',
  'laughed':'laugh','smiled':'smile','relaxed':'relax','worried':'worry','invited':'invite',
  'thanked':'thank','hugged':'hug','joined':'join','celebrated':'celebrate','landed':'land',
  'checked in':'check in','boarded':'board','packed':'pack','coughed':'cough','sneezed':'sneeze',
  'stretched':'stretch','exercised':'exercise','recovered':'recover',
  // Lv.4
  'explored':'explore','repeated':'repeat','agreed':'agree','refused':'refuse',
  'suggested':'suggest','explained':'explain','fed':'feed','hung':'hang','locked':'lock',
  'carried':'carry','unlocked':'unlock','baked':'bake','peeled':'peel','poured':'pour',
  'added':'add','heated':'heat','tried on':'try on','wore':'wear','fit':'fit',
  'exchanged':'exchange','refunded':'refund','copied':'copy','underlined':'underline',
  'corrected':'correct','practiced':'practice','solved':'solve','parked':'park',
  'departed':'depart','transferred':'transfer','stopped':'stop','missed':'miss',
  'organized':'organize','signed':'sign','reported':'report','scheduled':'schedule',
  'printed':'print','promised':'promise','forgave':'forgive','trusted':'trust',
  'encouraged':'encourage','respected':'respect','protected':'protect','avoided':'avoid',
  'checked':'check','turned on':'turn on','picked up':'pick up','put down':'put down',
  'turned off':'turn off','plugged in':'plug in','replied':'reply','introduced':'introduce',
  'understood':'understand','began':'begin','continued':'continue',
  // Lv.5
  'charged':'charge','connected':'connect','clicked':'click','deleted':'delete',
  'installed':'install','borrowed':'borrow','lent':'lend','delivered':'deliver',
  'canceled':'cancel','climbed':'climb','entered':'enter','exited':'exit',
  'crossed':'cross','reached':'reach','breathed':'breathe','healed':'heal',
  'replaced':'replace','repaired':'repair','unpacked':'unpack','booked':'book',
  'supported':'support','planned':'plan','improved':'improve','succeeded':'succeed',
  'decided':'decide','preferred':'prefer','watered':'water','planted':'plant',
  'decorated':'decorate','recycled':'recycle','stirred':'stir','dropped':'drop',
  'pushed':'push','pulled':'pull','lifted':'lift','described':'describe',
  'mentioned':'mention','recommended':'recommend','handled':'handle','warned':'warn',
  'prevented':'prevent','remained':'remain',
};

// future → base 매핑은 will 제거로 처리 (별도 맵 불필요)

// ═══════════════════════════════════════════
// 4. 기본 동사 추출 (answer + tense + question 기반)
// ═══════════════════════════════════════════
export function getBaseVerb(answer, tense, question) {
  if (!answer) return '';
  const trimmed = answer.trim();

  // 1. future: "will X" → X
  if (tense === 'future' && trimmed.startsWith('will ')) {
    return trimmed.replace(/^will\s+/i, '').toLowerCase();
  }

  // 2. present: answer 그대로
  if (tense === 'present') {
    return trimmed.toLowerCase();
  }

  // 3. past: PAST_TO_BASE 매핑에서 조회
  if (tense === 'past') {
    const lower = trimmed.toLowerCase();
    if (PAST_TO_BASE[lower]) return PAST_TO_BASE[lower];

    // 4. question에서 "X의 과거형" 패턴 추출
    if (question) {
      const m = question.match(/^([a-zA-Z][a-zA-Z\s]*?)\s*의\s*과거형/);
      if (m) return m[1].trim().toLowerCase();
    }

    // 5. 정규 동사 fallback: -ed 제거
    if (lower.endsWith('ied')) return lower.slice(0, -3) + 'y'; // studied → study
    if (lower.endsWith('ed')) {
      // doubled consonant: stopped → stop
      if (lower.length >= 4 && lower[lower.length - 3] === lower[lower.length - 4]) {
        return lower.slice(0, -3);
      }
      return lower.slice(0, -2);
    }
  }

  // 6. 최종 fallback
  return trimmed.toLowerCase();
}

// ═══════════════════════════════════════════
// 5. word_level 조회
// ═══════════════════════════════════════════
export function getWordLevel(answer, tense, question) {
  const base = getBaseVerb(answer, tense, question);
  return WORD_LEVEL_MAP[base] || 3; // 미분류는 기본 Lv.3
}

// ═══════════════════════════════════════════
// 6. question_level 계산 (게임별 조건부 보정)
// ═══════════════════════════════════════════
export function getQuestionLevel(record, gameType) {
  const answer = record.answer || '';
  const tense = record.tense || 'present';
  const question = record.question || '';

  const baseVerb = getBaseVerb(answer, tense, question);
  const wl = WORD_LEVEL_MAP[baseVerb] || 3;
  const isIrregular = IRREGULAR_VERBS.has(baseVerb);
  const answerLen = answer.length;
  const isCompound = answer.includes(' ');

  let ql = wl;

  if (gameType === 'typing') {
    // 긴 단어(≥7)이거나 복합동사이고 Lv3+인 경우 +1
    if ((answerLen >= 7 || isCompound) && wl >= 3) ql += 1;
    // 불규칙 과거형 +1
    if (tense === 'past' && isIrregular) ql += 1;
  } else if (gameType === 'spelling') {
    // 긴 단어(≥7)이고 Lv3+인 경우 +1 (present만, 복합동사는 excluded)
    if (answerLen >= 7 && wl >= 3) ql += 1;
  } else if (gameType === 'card-flip') {
    // 조정 없음 (인식이 기준)
  } else if (gameType === 'timed-quiz') {
    // 불규칙 과거형만 +1
    if (tense === 'past' && isIrregular) ql += 1;
  }

  return Math.min(Math.max(ql, 1), 5);
}

// ═══════════════════════════════════════════
// 7. 레벨 라벨
// ═══════════════════════════════════════════
export const LEVEL_LABELS = {
  1: 'Lv.1 왕초보',
  2: 'Lv.2 초급',
  3: 'Lv.3 초중급',
  4: 'Lv.4 중급',
  5: 'Lv.5 도전',
};