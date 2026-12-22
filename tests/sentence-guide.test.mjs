/**
 * sentenceGuide 단위 시험 — node --test tests/sentence-guide.test.mjs
 *
 * 영고 문장 만들기 웹진 (#/sentence-guide):
 *  · [누가] + [동사] + [무엇을·어디에] 3칸 조합
 *  · He/She → -s / -es / -ies 자동 변화 (I eat vs He eats · I go vs She goes · I study vs He studies)
 *  · 시제 카드 3장: He ate an apple / He eats an apple / He will eat an apple
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MIDDLES,
  RULE_CARDS,
  SUBJECTS,
  TENSES,
  VERBS,
  VERB_ORDER,
  YOUNGGO_3D_VERBS_URL,
  buildRuleExample,
  buildSentence,
  conjugateVerb,
  isThirdPerson,
  middlesForVerb,
  tenseVerb,
  verbsForMiddle,
} from '../src/lib/sentenceGuide.js';

test('동사 4종: eat/eats · go/goes · drink/drinks · study/studies', () => {
  assert.deepEqual(VERB_ORDER, ['eat', 'drink', 'go', 'study']);
  assert.equal(VERBS.eat.third, 'eats');
  assert.equal(VERBS.drink.third, 'drinks');
  assert.equal(VERBS.go.third, 'goes');
  assert.equal(VERBS.study.third, 'studies');
  assert.equal(VERBS.eat.rule, 's');
  assert.equal(VERBS.go.rule, 'es');
  assert.equal(VERBS.study.rule, 'ies');
});

test('He/She(3인칭 단수)만 동사가 -s/-es/-ies 로 바뀐다', () => {
  assert.equal(isThirdPerson('he'), true);
  assert.equal(isThirdPerson('she'), true);
  ['i', 'you', 'we'].forEach((s) => {
    assert.equal(isThirdPerson(s), false);
    assert.equal(conjugateVerb('eat', s), 'eat');
    assert.equal(conjugateVerb('go', s), 'go');
    assert.equal(conjugateVerb('study', s), 'study');
    assert.equal(conjugateVerb('drink', s), 'drink');
  });
  ['he', 'she'].forEach((s) => {
    assert.equal(conjugateVerb('eat', s), 'eats');
    assert.equal(conjugateVerb('go', s), 'goes');
    assert.equal(conjugateVerb('study', s), 'studies');
    assert.equal(conjugateVerb('drink', s), 'drinks');
  });
});

test('주어 5개: I / You / He / She / We', () => {
  assert.deepEqual(SUBJECTS.map((s) => s.en), ['I', 'You', 'He', 'She', 'We']);
});

test('I eat → He eats / She goes / He studies 자동 변화 문장', () => {
  const a = buildSentence({ subjectId: 'i', verbId: 'eat', middleId: 'apple' });
  assert.equal(a.en, 'I eat an apple.');
  assert.equal(a.changes, null);

  const b = buildSentence({ subjectId: 'he', verbId: 'eat', middleId: 'apple' });
  assert.equal(b.en, 'He eats an apple.');
  assert.deepEqual(b.changes, { from: 'eat', to: 'eats', rule: 's', ruleLabel: '+s' });
  assert.match(b.ko, /^그는 사과를 먹어요\.$/);

  const c = buildSentence({ subjectId: 'she', verbId: 'go', middleId: 'school' });
  assert.equal(c.en, 'She goes to school.');
  assert.equal(c.changes.to, 'goes');
  assert.equal(c.changes.ruleLabel, '+es');

  const d = buildSentence({ subjectId: 'he', verbId: 'study', middleId: 'english' });
  assert.equal(d.en, 'He studies English.');
  assert.equal(d.changes.to, 'studies');
  assert.equal(d.changes.ruleLabel, 'y → ies');

  const e = buildSentence({ subjectId: 'we', verbId: 'drink', middleId: 'milk' });
  assert.equal(e.en, 'We drink milk.');
  assert.equal(e.changes, null);
});

test('동사와 맞지 않는 중간 칸은 어울리는 칸으로 자동 교체된다', () => {
  // go 를 골랐는데 middle 이 apple 이면 → go 에 어울리는 첫 칸(to school)
  const s = buildSentence({ subjectId: 'he', verbId: 'go', middleId: 'apple' });
  assert.equal(s.middleId, 'school');
  assert.equal(s.en, 'He goes to school.');
  // eat 을 골랐는데 middle 이 school 이면 → eat 에 어울리는 칸(apple)
  const t = buildSentence({ subjectId: 'she', verbId: 'eat', middleId: 'school' });
  assert.equal(t.middleId, 'apple');
  assert.equal(t.en, 'She eats an apple.');
});

test('모든 (동사 × 어울리는 중간 칸 × 주어) 조합이 문법에 맞게 만들어진다', () => {
  SUBJECTS.forEach((sub) => {
    VERB_ORDER.forEach((vid) => {
      const mids = middlesForVerb(vid);
      assert.ok(mids.length > 0, `${vid} 에 어울리는 중간 칸이 있어야 한다`);
      mids.forEach((m) => {
        assert.ok(verbsForMiddle(m.id).includes(vid));
        const s = buildSentence({ subjectId: sub.id, verbId: vid, middleId: m.id });
        const expectedVerb = sub.third ? VERBS[vid].third : VERBS[vid].base;
        assert.equal(s.en, `${sub.en} ${expectedVerb} ${m.en}.`);
        assert.ok(!s.en.includes('undefined'));
        assert.ok(!s.ko.includes('undefined'));
      });
    });
  });
});

test('시제 카드 3장: He ate an apple / He eats an apple / He will eat an apple', () => {
  const past = buildSentence({ subjectId: 'he', verbId: 'eat', middleId: 'apple', tense: 'past' });
  const now = buildSentence({ subjectId: 'he', verbId: 'eat', middleId: 'apple', tense: 'present' });
  const future = buildSentence({ subjectId: 'he', verbId: 'eat', middleId: 'apple', tense: 'future' });
  assert.equal(past.en, 'He ate an apple.');
  assert.equal(now.en, 'He eats an apple.');
  assert.equal(future.en, 'He will eat an apple.');
  assert.equal(past.ko, '그는 사과를 먹었어요.');
  assert.equal(now.ko, '그는 사과를 먹어요.');
  assert.equal(future.ko, '그는 사과를 먹을 거예요.');

  assert.equal(tenseVerb('go', 'i', 'past'), 'went');
  assert.equal(tenseVerb('go', 'she', 'present'), 'goes');
  assert.equal(tenseVerb('go', 'she', 'future'), 'will go');
  assert.equal(tenseVerb('study', 'he', 'past'), 'studied');
  assert.equal(tenseVerb('drink', 'he', 'past'), 'drank');
  assert.deepEqual(TENSES.map((t) => t.id), ['past', 'present', 'future']);
});

test('규칙 카드 3장: +s · +es · y → ies 와 I ↔ He/She 비교', () => {
  assert.deepEqual(RULE_CARDS.map((r) => r.id), ['s', 'es', 'ies']);
  assert.equal(buildRuleExample('eat', 'i').text, 'I eat');
  assert.equal(buildRuleExample('eat', 'he').text, 'He eats');
  assert.equal(buildRuleExample('go', 'i').text, 'I go');
  assert.equal(buildRuleExample('go', 'she').text, 'She goes');
  assert.equal(buildRuleExample('study', 'i').text, 'I study');
  assert.equal(buildRuleExample('study', 'he').text, 'He studies');
  assert.equal(buildRuleExample('study', 'he').changed, true);
  assert.equal(buildRuleExample('study', 'we').changed, false);
});

test('중간 칸 목록(무엇을·어디에)이 비어 있지 않고 영고학원 3D 동사 링크가 있다', () => {
  assert.ok(MIDDLES.length >= 9);
  assert.match(YOUNGGO_3D_VERBS_URL, /younggo-3d-escape\/#\/verbs$/);
});
