/**
 * escapeQuestionBank.js — 영고 영어 미로 방탈출 문제은행 (180문항)
 *
 * · 단어 46 · 숙어 32 · 생활 회화 30 · 문법 43 · 독해 29 = 180문항
 * · 난이도(초등·중등·고등·수능)별로 나뉘어 있어 미로 코스에 맞는 문제가 나온다.
 * · 4지선다는 항상 서로 다른 보기 4개이고, 정답은 그중 하나다(검증 스크립트로 확인).
 * · 화면에서는 Fisher-Yates 셔플로 매 판 새 조합을 뽑고, 한 판 안에서 같은 문제를 다시 내지 않는다.
 *
 * 형식: q(id, cat, level, 문제, [보기4], 정답, 해설, 지문?)
 *   cat: word | phrase | conversation | grammar | reading
 */

function q(id, cat, level, prompt, options, answer, why, passage = '') {
  return { id, cat, level, prompt, options, answer, why, passage };
}

export const ESCAPE_QUESTION_BANK = [
  /* ───────────────────────────── 초등 (40) ───────────────────────────── */
  q('e-w01', 'word', '초등', '“사과”에 해당하는 영어 단어는?', ['banana', 'apple', 'grape', 'orange'], 'apple', 'apple = 사과'),
  q('e-w02', 'word', '초등', '“강아지”에 해당하는 영어 단어는?', ['cat', 'dog', 'bird', 'fish'], 'dog', 'dog = 강아지'),
  q('e-w03', 'word', '초등', '“학교”에 해당하는 영어 단어는?', ['house', 'school', 'store', 'park'], 'school', 'school = 학교'),
  q('e-w04', 'word', '초등', '“물”에 해당하는 영어 단어는?', ['milk', 'juice', 'water', 'bread'], 'water', 'water = 물'),
  q('e-w05', 'word', '초등', '“책”에 해당하는 영어 단어는?', ['pen', 'book', 'desk', 'bag'], 'book', 'book = 책'),
  q('e-w06', 'word', '초등', '“친구”에 해당하는 영어 단어는?', ['family', 'friend', 'teacher', 'doctor'], 'friend', 'friend = 친구'),
  q('e-w07', 'word', '초등', '“아침”에 해당하는 영어 단어는?', ['evening', 'morning', 'night', 'noon'], 'morning', 'morning = 아침'),
  q('e-w08', 'word', '초등', '“비”에 해당하는 영어 단어는?', ['snow', 'wind', 'rain', 'sun'], 'rain', 'rain = 비'),
  q('e-w09', 'word', '초등', '“의사”에 해당하는 영어 단어는?', ['teacher', 'doctor', 'driver', 'cook'], 'doctor', 'doctor = 의사'),
  q('e-w10', 'word', '초등', '“행복한”에 해당하는 영어 단어는?', ['sad', 'happy', 'angry', 'tired'], 'happy', 'happy = 행복한'),
  q('e-w11', 'word', '초등', '“크다”에 해당하는 영어 단어는?', ['small', 'big', 'short', 'thin'], 'big', 'big = 크다'),
  q('e-w12', 'word', '초등', '“노란색”에 해당하는 영어 단어는?', ['red', 'blue', 'yellow', 'green'], 'yellow', 'yellow = 노란색'),

  q('e-p01', 'phrase', '초등', '“일어나다”(침대에서)에 해당하는 표현은?', ['get on', 'get up', 'get off', 'get in'], 'get up', 'get up = (침대에서) 일어나다'),
  q('e-p02', 'phrase', '초등', '“숙제를 하다”에 해당하는 표현은?', ['make homework', 'do homework', 'play homework', 'take homework'], 'do homework', '숙제는 do homework 로 씁니다.'),
  q('e-p03', 'phrase', '초등', '“TV를 보다”에 해당하는 표현은?', ['look TV', 'see TV', 'watch TV', 'read TV'], 'watch TV', 'TV·영화는 watch 로 봅니다.'),
  q('e-p04', 'phrase', '초등', '“학교에 가다”에 해당하는 표현은?', ['go school', 'go to school', 'go at school', 'go in school'], 'go to school', 'go to + 장소 형태로 씁니다.'),
  q('e-p05', 'phrase', '초등', '“잘 지내?”에 해당하는 영어 표현은?', ['How old are you?', 'How are you?', 'What are you?', 'Who are you?'], 'How are you?', 'How are you? = 잘 지내?'),
  q('e-p06', 'phrase', '초등', '“고마워”에 해당하는 영어 표현은?', ['Sorry', 'Thank you', 'Excuse me', 'Good night'], 'Thank you', 'Thank you = 고마워'),
  q('e-p07', 'phrase', '초등', '“실례합니다”에 해당하는 영어 표현은?', ['Thank you', 'Excuse me', 'You are welcome', 'See you'], 'Excuse me', 'Excuse me = 실례합니다'),
  q('e-p08', 'phrase', '초등', '“몇 시야?”에 해당하는 영어 표현은?', ['What day is it?', 'What time is it?', 'How old is it?', 'Where is it?'], 'What time is it?', 'What time is it? = 몇 시야?'),

  q('e-c01', 'conversation', '초등', 'A: “How are you?” — 가장 알맞은 대답은?', ["I'm ten years old.", "I'm fine, thank you.", "It's a cat.", 'My name is Minji.'], "I'm fine, thank you.", 'How are you? 에는 I am fine, thank you. 로 답합니다.'),
  q('e-c02', 'conversation', '초등', 'A: “What’s your name?” — 가장 알맞은 대답은?', ["I'm fine.", 'My name is Jinu.', "I'm from Korea.", 'Yes, I do.'], 'My name is Jinu.', '이름을 물으면 My name is ~ 로 답합니다.'),
  q('e-c03', 'conversation', '초등', '가게에서 점원이 “Here you are.”라고 했습니다. 알맞은 대답은?', ["You're welcome.", 'Thank you.', 'Excuse me.', 'Goodbye.'], 'Thank you.', '물건을 받으면 Thank you. 로 답합니다.'),
  q('e-c04', 'conversation', '초등', '점원: “Can I help you?” — 가게에서 알맞은 대답은?', ['Yes, please. I want a pencil.', 'I am ten years old.', 'She is my sister.', 'It is raining.'], 'Yes, please. I want a pencil.', '도움이 필요한지 물을 때는 원하는 것을 말합니다.'),
  q('e-c05', 'conversation', '초등', 'A: “See you tomorrow.” — 알맞은 대답은?', ['Good morning.', 'See you!', 'Nice to meet you.', "I'm sorry."], 'See you!', 'See you tomorrow. 에는 See you! 로 답합니다.'),
  q('e-c06', 'conversation', '초등', 'A: “How old are you?” — 알맞은 대답은?', ["I'm from Korea.", "I'm ten years old.", 'My name is Mina.', "It's Monday."], "I'm ten years old.", '나이는 I am ~ years old. 로 답합니다.'),
  q('e-c07', 'conversation', '초등', 'A: “Where are you from?” — 알맞은 대답은?', ["I'm fine.", "I'm from Korea.", "I'm ten.", 'I like apples.'], "I'm from Korea.", '출신은 I am from ~ 로 답합니다.'),
  q('e-c08', 'conversation', '초등', 'A: “Do you like apples?” — 알맞은 대답은?', ['Yes, I do.', 'Yes, I am.', 'Yes, I can.', 'Yes, it is.'], 'Yes, I do.', 'Do you ~? 질문에는 Yes, I do. / No, I don’t. 로 답합니다.'),

  q('e-g01', 'grammar', '초등', 'I ___ a student.  빈칸에 알맞은 것은?', ['am', 'is', 'are', 'be'], 'am', 'I 뒤에는 be 동사 am 을 씁니다.'),
  q('e-g02', 'grammar', '초등', 'She ___ my sister.  빈칸에 알맞은 것은?', ['is', 'are', 'am', 'be'], 'is', '3인칭 단수 주어 she 뒤에는 is 를 씁니다.'),
  q('e-g03', 'grammar', '초등', 'They ___ happy.  빈칸에 알맞은 것은?', ['is', 'am', 'are', 'be'], 'are', '복수 주어 they 뒤에는 are 를 씁니다.'),
  q('e-g04', 'grammar', '초등', 'He ___ soccer every day.  빈칸에 알맞은 것은?', ['play', 'plays', 'playing', 'played'], 'plays', '3인칭 단수 주어 he 뒤 동사에는 -s 를 붙입니다.'),
  q('e-g05', 'grammar', '초등', 'I have two ___.  빈칸에 알맞은 것은?', ['book', 'books', 'bookes', 'a book'], 'books', 'two 뒤에는 복수형 books 를 씁니다.'),
  q('e-g06', 'grammar', '초등', 'This is ___ apple.  빈칸에 알맞은 것은?', ['a', 'an', 'the', 'two'], 'an', '모음 소리로 시작하는 apple 앞에는 an 을 씁니다.'),
  q('e-g07', 'grammar', '초등', 'There ___ a cat on the sofa.  빈칸에 알맞은 것은?', ['is', 'are', 'am', 'be'], 'is', 'a cat 은 단수라서 There is 를 씁니다.'),
  q('e-g08', 'grammar', '초등', 'My brother ___ TV now.  빈칸에 알맞은 것은?', ['watch', 'watches', 'is watching', 'watched'], 'is watching', 'now(지금)가 있으므로 현재진행형 is watching 을 씁니다.'),
  q('e-g09', 'grammar', '초등', 'I ___ to the park yesterday.  빈칸에 알맞은 것은?', ['go', 'goes', 'went', 'going'], 'went', 'yesterday(어제)가 있으므로 과거형 went 를 씁니다.'),

  q('e-r01', 'reading', '초등', '지문: “Tom has a cat. The cat is white. Tom likes to play with the cat.”  고양이의 색은?', ['black', 'white', 'brown', 'gray'], 'white', 'The cat is white. 에서 색을 알 수 있습니다.'),
  q('e-r02', 'reading', '초등', '지문: “Mina goes to school at eight. She walks with her friend.”  Mina는 어떻게 학교에 가나요?', ['She takes a bus.', 'She walks.', 'She rides a bike.', 'She takes a taxi.'], 'She walks.', 'She walks with her friend. 에서 걸어간다는 것을 알 수 있습니다.'),
  q('e-r03', 'reading', '초등', '지문: “I like apples, but I don’t like bananas.”  글쓴이가 좋아하지 않는 것은?', ['apples', 'bananas', 'cats', 'milk'], 'bananas', 'I don’t like bananas. 에서 알 수 있습니다.'),

  /* ───────────────────────────── 중등 (48) ───────────────────────────── */
  q('m-w01', 'word', '중등', '“용감한”에 해당하는 영어 단어는?', ['afraid', 'brave', 'shy', 'weak'], 'brave', 'brave = 용감한'),
  q('m-w02', 'word', '중등', '“경험”에 해당하는 영어 단어는?', ['experiment', 'experience', 'example', 'exercise'], 'experience', 'experience = 경험'),
  q('m-w03', 'word', '중등', '“환경”에 해당하는 영어 단어는?', ['equipment', 'environment', 'entertainment', 'entrance'], 'environment', 'environment = 환경'),
  q('m-w04', 'word', '중등', '“결정하다”에 해당하는 영어 단어는?', ['divide', 'decide', 'deliver', 'describe'], 'decide', 'decide = 결정하다'),
  q('m-w05', 'word', '중등', '“설명하다”에 해당하는 영어 단어는?', ['complain', 'explain', 'exchange', 'expect'], 'explain', 'explain = 설명하다'),
  q('m-w06', 'word', '중등', '“상상하다”에 해당하는 영어 단어는?', ['imagine', 'imitate', 'improve', 'include'], 'imagine', 'imagine = 상상하다'),
  q('m-w07', 'word', '중등', '“성공”에 해당하는 영어 단어는?', ['success', 'suggest', 'subject', 'surprise'], 'success', 'success = 성공'),
  q('m-w08', 'word', '중등', '“습관”에 해당하는 영어 단어는?', ['hobby', 'habit', 'harvest', 'helmet'], 'habit', 'habit = 습관'),
  q('m-w09', 'word', '중등', '“조용한”에 해당하는 영어 단어는?', ['quick', 'quiet', 'quite', 'quiz'], 'quiet', 'quiet = 조용한'),
  q('m-w10', 'word', '중등', '“빌리다”에 해당하는 영어 단어는?', ['lend', 'borrow', 'buy', 'break'], 'borrow', 'borrow = (남의 것을) 빌리다 / lend = 빌려주다'),
  q('m-w11', 'word', '중등', '“도착하다”에 해당하는 영어 단어는?', ['leave', 'arrive', 'depart', 'move'], 'arrive', 'arrive = 도착하다'),
  q('m-w12', 'word', '중등', '“필요한”에 해당하는 영어 단어는?', ['nervous', 'necessary', 'negative', 'national'], 'necessary', 'necessary = 필요한'),

  q('m-p01', 'phrase', '중등', '“포기하다”에 해당하는 표현은?', ['give away', 'give up', 'give back', 'give out'], 'give up', 'give up = 포기하다'),
  q('m-p02', 'phrase', '중등', '“돌아가다”(원래대로)에 해당하는 표현은?', ['go out', 'go back', 'go over', 'go down'], 'go back', 'go back = 돌아가다'),
  q('m-p03', 'phrase', '중등', '(사전에서) “찾아보다”에 해당하는 표현은?', ['look for', 'look up', 'look at', 'look after'], 'look up', 'look up = (사전에서) 찾아보다'),
  q('m-p04', 'phrase', '중등', '“~와 사이좋게 지내다”에 해당하는 표현은?', ['get away with', 'get along with', 'get rid of', 'get out of'], 'get along with', 'get along with = ~와 사이좋게 지내다'),
  q('m-p05', 'phrase', '중등', '“~을 돌보다”에 해당하는 표현은?', ['take part in', 'take care of', 'take off', 'take after'], 'take care of', 'take care of = ~을 돌보다'),
  q('m-p06', 'phrase', '중등', '“~때문에”에 해당하는 표현은?', ['because', 'because of', 'although', 'in spite'], 'because of', 'because of 뒤에는 명사가 옵니다.'),
  q('m-p07', 'phrase', '중등', '“~하는 데 익숙하다”에 해당하는 표현은?', ['used to', 'be used to', 'be using', 'use to'], 'be used to', 'be used to + 명사/동명사 = ~에 익숙하다'),
  q('m-p08', 'phrase', '중등', '“결국”에 해당하는 표현은?', ['at the end', 'in the end', 'on the end', 'by the end'], 'in the end', 'in the end = 결국'),

  q('m-c01', 'conversation', '중등', 'A: “How was your weekend?” — 가장 알맞은 대답은?', ["It is a pencil.", 'It was great. I went hiking.', 'I am thirteen.', 'Yes, I like it.'], 'It was great. I went hiking.', '주말이 어땠는지 묻는 질문에는 그 경험을 답합니다.'),
  q('m-c02', 'conversation', '중등', 'A: “Would you like some water?” — 가장 알맞은 대답은?', ['Yes, please.', 'Yes, I am.', 'Yes, I do.', 'Yes, it is.'], 'Yes, please.', 'Would you like ~? 제안에는 Yes, please. / No, thanks. 로 답합니다.'),
  q('m-c03', 'conversation', '중등', 'A: “I’m sorry I’m late.” — 가장 알맞은 대답은?', ["You're welcome.", "That's okay.", 'Nice to meet you.', 'Here you are.'], "That's okay.", '사과에는 That’s okay. / No problem. 으로 답합니다.'),
  q('m-c04', 'conversation', '중등', 'A: “May I use your phone?” — 가장 알맞은 대답은?', ['Yes, you may not.', 'Sure, go ahead.', "You're welcome.", "It doesn't matter."], 'Sure, go ahead.', '허락할 때는 Sure, go ahead. 로 답합니다.'),
  q('m-c05', 'conversation', '중등', 'A: “What do you think of this song?” — 가장 알맞은 대답은?', ["I think it's catchy.", "I'm thinking.", 'It thinks so.', 'Yes, I think.'], "I think it's catchy.", '의견을 물을 때는 I think ~ 로 자신의 생각을 말합니다.'),
  q('m-c06', 'conversation', '중등', 'A: “How long does it take?” — 가장 알맞은 대답은?', ['About ten minutes.', 'Ten times.', 'For ten minutes ago.', 'It takes ten.'], 'About ten minutes.', '걸리는 시간은 About ten minutes. 처럼 답합니다.'),
  q('m-c07', 'conversation', '중등', 'A: “Let’s meet at the library.” — 가장 알맞은 대답은?', ['Sounds good.', "You're welcome.", "I'm sorry.", 'Yes, I met.'], 'Sounds good.', '제안을 받아들일 때 Sounds good. 이라고 합니다.'),
  q('m-c08', 'conversation', '중등', 'A: “Could you say that again?” — 가장 알맞은 대답은?', ['Sure. I said we should leave early.', 'Yes, I could.', 'No, thank you.', 'I said it yesterday.'], 'Sure. I said we should leave early.', '다시 말해 달라는 요청에는 방금 한 말을 다시 전합니다.'),

  q('m-g01', 'grammar', '중등', 'He ___ to school yesterday.  빈칸에 알맞은 것은?', ['go', 'goes', 'went', 'going'], 'went', 'yesterday 가 있으므로 과거형 went 를 씁니다.'),
  q('m-g02', 'grammar', '중등', 'I ___ TV when he called.  빈칸에 알맞은 것은?', ['watched', 'was watching', 'watch', 'am watching'], 'was watching', '전화가 왔을 때 하고 있던 일은 과거진행형 was watching 으로 씁니다.'),
  q('m-g03', 'grammar', '중등', 'She has ___ in Seoul for three years.  빈칸에 알맞은 것은?', ['live', 'lived', 'living', 'lives'], 'lived', 'has + 과거분사(현재완료) 형태라서 lived 가 맞습니다.'),
  q('m-g04', 'grammar', '중등', 'If it ___ tomorrow, we will stay home.  빈칸에 알맞은 것은?', ['rain', 'rains', 'rained', 'raining'], 'rains', '미래를 말하는 if 절에서는 현재형을 씁니다.'),
  q('m-g05', 'grammar', '중등', 'This book is ___ than that one.  빈칸에 알맞은 것은?', ['interesting', 'more interesting', 'most interesting', 'much interesting'], 'more interesting', '긴 형용사의 비교급은 more + 형용사입니다.'),
  q('m-g06', 'grammar', '중등', 'I enjoy ___ music.  빈칸에 알맞은 것은?', ['listen', 'listening', 'to listen', 'listened'], 'listening', 'enjoy 뒤에는 동명사(-ing)가 옵니다.'),
  q('m-g07', 'grammar', '중등', 'He is good ___ math.  빈칸에 알맞은 것은?', ['at', 'in', 'on', 'for'], 'at', 'be good at = ~을 잘하다'),
  q('m-g08', 'grammar', '중등', 'I ___ my homework already.  빈칸에 알맞은 것은?', ['finish', 'finished', 'have finished', 'finishing'], 'have finished', 'already(이미)와 함께 현재완료 have finished 를 씁니다.'),
  q('m-g09', 'grammar', '중등', 'Neither Tom nor his friends ___ ready.  빈칸에 알맞은 것은?', ['is', 'are', 'was', 'be'], 'are', 'neither A nor B 에서 동사는 가까운 B(his friends)에 맞춥니다.'),
  q('m-g10', 'grammar', '중등', 'The man ___ is talking to Mina is my teacher.  빈칸에 알맞은 것은?', ['who', 'which', 'whose', 'what'], 'who', '사람을 선행사로 하는 주격 관계대명사는 who 입니다.'),
  q('m-g11', 'grammar', '중등', 'There ___ many books on the desk.  빈칸에 알맞은 것은?', ['is', 'are', 'was', 'be'], 'are', 'many books 는 복수라서 There are 를 씁니다.'),
  q('m-g12', 'grammar', '중등', 'I don’t have ___ money.  빈칸에 알맞은 것은?', ['some', 'any', 'many', 'a'], 'any', '부정문에서는 some 대신 any 를 씁니다.'),

  q('m-r01', 'reading', '중등', '지문: “Many students feel tired in the morning because they go to bed late. Doctors say teenagers need about nine hours of sleep.”  학생들이 아침에 피곤한 이유는?', ['They eat too much.', 'They go to bed late.', 'They exercise too much.', 'They sleep nine hours.'], 'They go to bed late.', 'because they go to bed late 에서 이유를 알 수 있습니다.'),
  q('m-r02', 'reading', '중등', '지문: “The city opened a new bike path last week. It runs from the park to the river. The city hopes more people will ride bikes instead of cars.”  시는 무엇을 바라나요?', ['More people will drive cars.', 'More people will ride bikes.', 'People will build houses.', 'People will visit the park.'], 'More people will ride bikes.', 'The city hopes more people will ride bikes. 에서 알 수 있습니다.'),
  q('m-r03', 'reading', '중등', '지문: “Sunmi wanted to buy a gift for her mother. She saved her pocket money for three months and bought a small scarf.”  Sunmi는 어떻게 돈을 마련했나요?', ['She borrowed it from a friend.', 'She saved her pocket money.', 'She sold her scarf.', 'Her mother gave it to her.'], 'She saved her pocket money.', 'She saved her pocket money for three months. 에서 알 수 있습니다.'),
  q('m-r04', 'reading', '중등', '지문: “Our school library has a rule: you can borrow up to three books for two weeks. If you return them late, you cannot borrow new books for a week.”  책을 늦게 반납하면?', ['You pay three dollars.', 'You cannot borrow new books for a week.', 'You must buy the books.', 'You cannot enter the library.'], 'You cannot borrow new books for a week.', 'If you return them late, you cannot borrow new books for a week. 에서 알 수 있습니다.'),
  q('m-r05', 'reading', '중등', '지문: “Jinho’s team lost the game, but they were not sad. They learned a lot from the stronger team and decided to practice more.”  경기 후 팀의 태도는?', ['They were angry.', 'They were positive.', 'They were bored.', 'They were sleepy.'], 'They were positive.', 'not sad 하고 배운 점을 말하므로 긍정적인 태도입니다.'),
  q('m-r06', 'reading', '중등', '지문: “You should turn off the lights when you leave the room. This simple habit saves energy and lowers your electricity bill.”  글의 주제는?', ['Lights are expensive.', 'Turning off lights saves energy.', 'You should leave lights on.', 'Electricity is free.'], 'Turning off lights saves energy.', '불을 끄는 습관이 에너지를 아낀다는 것이 중심 내용입니다.'),
  q('m-r07', 'reading', '중등', '지문: “The festival was planned for Saturday, but heavy rain changed the plan. It will now be held on Sunday at the same place.”  축제는 언제 열리나요?', ['Saturday', 'Sunday', 'Friday', 'Monday'], 'Sunday', 'It will now be held on Sunday. 에서 알 수 있습니다.'),
  q('m-r08', 'reading', '중등', '지문: “Tom exercises every morning before school. At first it was hard, but now he feels stronger and sleeps better.”  Tom에게 생긴 변화는?', ['He wakes up late.', 'He feels stronger and sleeps better.', 'He stopped exercising.', 'He goes to school earlier.'], 'He feels stronger and sleeps better.', 'now he feels stronger and sleeps better. 에서 알 수 있습니다.'),

  /* ───────────────────────────── 고등 (48) ───────────────────────────── */
  q('h-w01', 'word', '고등', '“협력하다”에 해당하는 영어 단어는?', ['compete', 'collaborate', 'calculate', 'celebrate'], 'collaborate', 'collaborate = 협력하다'),
  q('h-w02', 'word', '고등', '“포괄적인”에 해당하는 영어 단어는?', ['competitive', 'comprehensive', 'compulsory', 'complicated'], 'comprehensive', 'comprehensive = 포괄적인'),
  q('h-w03', 'word', '고등', '“설득하다”에 해당하는 영어 단어는?', ['pursue', 'persuade', 'pretend', 'permit'], 'persuade', 'persuade = 설득하다'),
  q('h-w04', 'word', '고등', '“증가하다”에 해당하는 영어 단어는?', ['decrease', 'increase', 'improve', 'insist'], 'increase', 'increase = 증가하다'),
  q('h-w05', 'word', '고등', '“모호한”에 해당하는 영어 단어는?', ['ambitious', 'ambiguous', 'obvious', 'anxious'], 'ambiguous', 'ambiguous = 모호한'),
  q('h-w06', 'word', '고등', '“동기”에 해당하는 영어 단어는?', ['movement', 'motivation', 'memory', 'method'], 'motivation', 'motivation = 동기·의욕'),
  q('h-w07', 'word', '고등', '“제출하다”에 해당하는 영어 단어는?', ['permit', 'submit', 'substitute', 'succeed'], 'submit', 'submit = 제출하다'),
  q('h-w08', 'word', '고등', '“유지하다”에 해당하는 영어 단어는?', ['obtain', 'maintain', 'contain', 'explain'], 'maintain', 'maintain = 유지하다'),
  q('h-w09', 'word', '고등', '“대체하다”에 해당하는 영어 단어는?', ['place', 'replace', 'produce', 'purchase'], 'replace', 'replace = 대체하다'),
  q('h-w10', 'word', '고등', '“인식하다”에 해당하는 영어 단어는?', ['remember', 'recognize', 'refuse', 'repeat'], 'recognize', 'recognize = 알아보다·인식하다'),
  q('h-w11', 'word', '고등', '“충분한”에 해당하는 영어 단어는?', ['efficient', 'sufficient', 'frequent', 'dependent'], 'sufficient', 'sufficient = 충분한'),
  q('h-w12', 'word', '고등', '“다양한”에 해당하는 영어 단어는?', ['reverse', 'diverse', 'direct', 'distant'], 'diverse', 'diverse = 다양한'),

  q('h-p01', 'phrase', '고등', '“~을 대신해서”에 해당하는 표현은?', ['in case of', 'instead of', 'in front of', 'in spite of'], 'instead of', 'instead of = ~ 대신에'),
  q('h-p02', 'phrase', '고등', '“~에도 불구하고”에 해당하는 표현은?', ['in spite of', 'in terms of', 'in charge of', 'on behalf of'], 'in spite of', 'in spite of = ~에도 불구하고'),
  q('h-p03', 'phrase', '고등', '“~을 담당하다”에 해당하는 표현은?', ['be in charge of', 'be in favor of', 'be aware of', 'be fond of'], 'be in charge of', 'be in charge of = ~을 담당하다'),
  q('h-p04', 'phrase', '고등', '“우연히 만나다”에 해당하는 표현은?', ['run out of', 'run into', 'run over', 'run away'], 'run into', 'run into = 우연히 만나다'),
  q('h-p05', 'phrase', '고등', '“~에 기여하다”에 해당하는 표현은?', ['contribute to', 'belong to', 'refer to', 'respond to'], 'contribute to', 'contribute to = ~에 기여하다'),
  q('h-p06', 'phrase', '고등', '“고려하다”에 해당하는 표현은?', ['take into account', 'take for granted', 'take part in', 'take advantage of'], 'take into account', 'take into account = 고려하다'),
  q('h-p07', 'phrase', '고등', '“~하는 경향이 있다”에 해당하는 표현은?', ['tend to', 'turn to', 'lead to', 'refer to'], 'tend to', 'tend to = ~하는 경향이 있다'),
  q('h-p08', 'phrase', '고등', '“마침내”에 해당하는 표현은?', ['suddenly', 'eventually', 'immediately', 'frequently'], 'eventually', 'eventually = 마침내·결국'),

  q('h-c01', 'conversation', '고등', 'A: “I’m afraid I can’t make it to the meeting.” — 가장 알맞은 대답은?', ['Congratulations!', "That's all right. I'll send you the notes.", "I'm afraid, too.", 'You must come.'], "That's all right. I'll send you the notes.", '참석하지 못한다는 말에는 괜찮다고 답하고 대안을 제안합니다.'),
  q('h-c02', 'conversation', '고등', 'A: “Would you mind opening the window?” — 가장 알맞은 대답은?', ['Yes, I mind.', 'Not at all.', "No, I wouldn't mind to.", 'Thanks, you too.'], 'Not at all.', 'Would you mind ~? 에는 Not at all.(괜찮아요) 로 답합니다.'),
  q('h-c03', 'conversation', '고등', 'A: “Can I take a rain check?” — 가장 알맞은 대답은?', ['Sure, no problem.', "It's raining.", 'Yes, you can take it.', 'I have a check.'], 'Sure, no problem.', 'take a rain check = 다음으로 미루다. 상대의 요청을 흔쾌히 받아들입니다.'),
  q('h-c04', 'conversation', '고등', 'A: “What do you do for a living?” — 가장 알맞은 대답은?', ["I'm fine, thanks.", "I'm a software engineer.", 'I live in Seoul.', 'I do my best.'], "I'm a software engineer.", '직업을 묻는 질문에는 하는 일을 답합니다.'),
  q('h-c05', 'conversation', '고등', 'A: “I couldn’t have done it without your help.” — 가장 알맞은 대답은?', ["You're welcome to come.", "I'm glad I could help.", "No, you couldn't.", 'Where were you?'], "I'm glad I could help.", '도움을 고마워하는 말에는 도움이 되어 기쁘다는 뜻으로 답합니다.'),
  q('h-c06', 'conversation', '고등', 'A: “Let’s call it a day.” — 가장 알맞은 대답은?', ['What day is it?', "Good idea. We've done enough for today.", "I'll call you later.", "It's a nice day."], "Good idea. We've done enough for today.", 'call it a day = 오늘은 이만 끝내다.'),
  q('h-c07', 'conversation', '고등', 'A: “Could you give me a hand with this box?” — 가장 알맞은 대답은?', ['Yes, you can hand it in.', 'Sure, let me help you.', 'I need a box.', "No, I'm handing it."], 'Sure, let me help you.', 'give someone a hand = 돕다.'),
  q('h-c08', 'conversation', '고등', 'A: “How come you didn’t come to the party?” — 가장 알맞은 대답은?', ['I came by bus.', 'I had to work late.', 'Because I did.', 'Yes, I did.'], 'I had to work late.', 'How come ~? = 왜 ~? 이유를 묻는 질문입니다.'),

  q('h-g01', 'grammar', '고등', 'Hardly ___ the lecture when he fell asleep.  빈칸에 알맞은 것은?', ['he had started', 'had he started', 'did he start', 'started he'], 'had he started', 'Hardly 가 문두에 오면 주어·동사가 도치됩니다: Hardly had he started ~'),
  q('h-g02', 'grammar', '고등', 'The report ___ by the manager tomorrow.  빈칸에 알맞은 것은?', ['will submit', 'will be submitted', 'will submitted', 'submits'], 'will be submitted', '보고서는 제출되는 대상이므로 수동태 will be submitted 입니다.'),
  q('h-g03', 'grammar', '고등', 'Had I known the truth, I ___ you.  빈칸에 알맞은 것은?', ['would tell', 'would have told', 'had told', 'told'], 'would have told', 'Had I known = If I had known (가정법 과거완료) → 주절은 would have p.p.'),
  q('h-g04', 'grammar', '고등', 'She suggested that he ___ early.  빈칸에 알맞은 것은?', ['leave', 'leaves', 'left', 'leaving'], 'leave', 'suggest that + 주어 + (should) 동사원형'),
  q('h-g05', 'grammar', '고등', 'The number of students ___ increasing every year.  빈칸에 알맞은 것은?', ['are', 'is', 'were', 'have'], 'is', 'the number of 뒤 동사는 단수(is)로 받습니다.'),
  q('h-g06', 'grammar', '고등', 'It was not until midnight ___ he finished his work.  빈칸에 알맞은 것은?', ['that', 'when', 'which', 'then'], 'that', 'It was not until ~ that 강조 구문입니다.'),
  q('h-g07', 'grammar', '고등', '___ the heavy rain, the game continued.  빈칸에 알맞은 것은?', ['Although', 'Despite', 'However', 'Because'], 'Despite', 'Despite + 명사(the heavy rain) = ~에도 불구하고'),
  q('h-g08', 'grammar', '고등', 'This is the book ___ cover was designed by my sister.  빈칸에 알맞은 것은?', ['which', 'who', 'whose', 'that'], 'whose', '소유격 관계대명사 whose 가 cover 앞에 옵니다.'),
  q('h-g09', 'grammar', '고등', 'He was so tired ___ he could not speak.  빈칸에 알맞은 것은?', ['as', 'that', 'than', 'so'], 'that', 'so + 형용사 + that 절 = 너무 ~해서 …하다'),
  q('h-g10', 'grammar', '고등', 'I’d rather you ___ now.  빈칸에 알맞은 것은?', ['stay', 'stayed', 'would stay', 'staying'], 'stayed', 'I would rather + 주어 + 과거형: I’d rather you stayed.'),
  q('h-g11', 'grammar', '고등', 'No sooner had we arrived ___ it started to snow.  빈칸에 알맞은 것은?', ['when', 'than', 'then', 'as'], 'than', 'No sooner ~ than … = ~하자마자 …했다'),
  q('h-g12', 'grammar', '고등', 'The more you practice, ___ you become.  빈칸에 알맞은 것은?', ['the better', 'the best', 'better', 'the good'], 'the better', 'The more ~, the better … = ~할수록 더 …하다'),

  q('h-r01', 'reading', '고등', '지문: “In many countries, people are working longer hours than before. Although technology has made some tasks faster, it has also made it harder to stop working. Experts suggest setting a clear end to the workday.”  전문가들의 제안은?', ['Work longer hours.', 'Set a clear end to the workday.', 'Stop using technology.', 'Start work earlier.'], 'Set a clear end to the workday.', 'Experts suggest setting a clear end to the workday. 에서 알 수 있습니다.'),
  q('h-r02', 'reading', '고등', '지문: “The artist painted the same mountain fifty times in different seasons. She said that the mountain was never the same, and that she was really painting time.”  화가가 같은 산을 반복해 그린 이유는?', ['Because she forgot the other mountains.', 'To show how it changes over time.', 'To sell fifty paintings.', 'Because she liked the mountain’s shape only.'], 'To show how it changes over time.', 'she was really painting time 이라는 말에서 시간의 변화를 담으려 했음을 알 수 있습니다.'),
  q('h-r03', 'reading', '고등', '지문: “Some students memorize words without context. They can pass a quick test, but they often forget the words later. Learning words in sentences helps them remember longer.”  글의 권고는?', ['Memorizing words alone.', 'Learning words in sentences.', 'Taking fewer tests.', 'Forgetting difficult words.'], 'Learning words in sentences.', '문장 속에서 단어를 배우면 더 오래 기억한다는 내용입니다.'),
  q('h-r04', 'reading', '고등', '지문: “The company offered free snacks to reduce morning visits to the hospital. Since the program began, the number of employees who called in sick has dropped by 20 percent.”  이 프로그램의 결과는?', ['More snacks were sold.', 'Fewer employees called in sick.', 'The hospital closed.', 'Employees worked fewer hours.'], 'Fewer employees called in sick.', 'called in sick 한 직원 수가 20% 줄었다는 결과가 나옵니다.'),
  q('h-r05', 'reading', '고등', '지문: “Although the novel was criticized at first, it slowly gained readers through word of mouth. Ten years later, it is taught in schools.”  소설이 인기를 얻은 방식은?', ['It won a prize right away.', 'Readers recommended it to others.', 'Schools bought it first.', 'The author sold it online.'], 'Readers recommended it to others.', 'word of mouth = 입소문. 독자들이 서로 추천하며 퍼졌습니다.'),
  q('h-r06', 'reading', '고등', '지문: “A new study found that walking for twenty minutes after a meal helps control blood sugar. However, the researchers warn that walking is not a replacement for medicine.”  연구진이 경고하는 것은?', ['Walking is harmful after meals.', 'Walking does not replace medicine.', 'Twenty minutes is too long.', 'Blood sugar cannot be controlled.'], 'Walking does not replace medicine.', 'walking is not a replacement for medicine 에서 알 수 있습니다.'),
  q('h-r07', 'reading', '고등', '지문: “Many museums now use mobile apps to guide visitors. The apps offer maps and explanations, but some visitors say they would rather look at the artworks than at their phones.”  일부 관람객의 우려는?', ['The apps are not free.', 'People focus on phones instead of art.', 'The maps are wrong.', 'Museums are too crowded.'], 'People focus on phones instead of art.', '작품 대신 휴대폰을 보게 된다는 점을 걱정합니다.'),
  q('h-r08', 'reading', '고등', '지문: “The village built a small library in an old bus. Children come every afternoon, and adults borrow books on weekends. The library has become a meeting place for the whole village.”  이 도서관의 특별한 점은?', ['It is open only at night.', 'It is inside an old bus.', 'It sells books to visitors.', 'It is only for children.'], 'It is inside an old bus.', 'built a small library in an old bus 에서 알 수 있습니다.'),

  /* ───────────────────────────── 수능 (44) ───────────────────────────── */
  q('s-w01', 'word', '수능', '“논란의 여지가 있는”에 해당하는 영어 단어는?', ['conventional', 'controversial', 'confidential', 'conscious'], 'controversial', 'controversial = 논란의 여지가 있는'),
  q('s-w02', 'word', '수능', '“불가피한”에 해당하는 영어 단어는?', ['incredible', 'inevitable', 'invisible', 'independent'], 'inevitable', 'inevitable = 불가피한'),
  q('s-w03', 'word', '수능', '“가설”에 해당하는 영어 단어는?', ['hierarchy', 'hypothesis', 'heritage', 'highlight'], 'hypothesis', 'hypothesis = 가설'),
  q('s-w04', 'word', '수능', '“통찰력”에 해당하는 영어 단어는?', ['incident', 'insight', 'instance', 'instinct'], 'insight', 'insight = 통찰력'),
  q('s-w05', 'word', '수능', '“완화하다”에 해당하는 영어 단어는?', ['allocate', 'alleviate', 'alternate', 'associate'], 'alleviate', 'alleviate = (고통을) 완화하다'),
  q('s-w06', 'word', '수능', '“옹호하다”에 해당하는 영어 단어는?', ['advertise', 'advocate', 'advise', 'afford'], 'advocate', 'advocate = 옹호하다'),
  q('s-w07', 'word', '수능', '“일관된”에 해당하는 영어 단어는?', ['confident', 'consistent', 'constant', 'convenient'], 'consistent', 'consistent = 일관된'),
  q('s-w08', 'word', '수능', '“축적하다”에 해당하는 영어 단어는?', ['accelerate', 'accumulate', 'accommodate', 'accompany'], 'accumulate', 'accumulate = 축적하다'),
  q('s-w09', 'word', '수능', '“회복력”에 해당하는 영어 단어는?', ['reliance', 'resilience', 'resistance', 'resemblance'], 'resilience', 'resilience = 회복력'),
  q('s-w10', 'word', '수능', '“명백한”에 해당하는 영어 단어는?', ['elegant', 'evident', 'envious', 'eager'], 'evident', 'evident = 명백한'),

  q('s-p01', 'phrase', '수능', '“~을 간과하다”에 해당하는 표현은?', ['overtake', 'overlook', 'overcome', 'overturn'], 'overlook', 'overlook = 간과하다'),
  q('s-p02', 'phrase', '수능', '“~에 의존하다”에 해당하는 표현은?', ['rely on', 'reflect on', 'refer to', 'respond to'], 'rely on', 'rely on = ~에 의존하다'),
  q('s-p03', 'phrase', '수능', '“~을 맡다”(책임을)에 해당하는 표현은?', ['take on', 'take off', 'take over', 'take up'], 'take on', 'take on = (책임·역할을) 맡다'),
  q('s-p04', 'phrase', '수능', '“~을 야기하다”에 해당하는 표현은?', ['give in to', 'give rise to', 'give way to', 'give birth of'], 'give rise to', 'give rise to = ~을 야기하다'),
  q('s-p05', 'phrase', '수능', '“~와 관련하여”에 해당하는 표현은?', ['with regard to', 'in regard of', 'regardless to', 'as regard'], 'with regard to', 'with regard to = ~에 관하여'),
  q('s-p06', 'phrase', '수능', '“~을 고려할 때”에 해당하는 표현은?', ['given that', 'despite that', 'instead of', 'rather than'], 'given that', 'given that = ~을 고려하면'),
  q('s-p07', 'phrase', '수능', '“~을 촉진하다”에 해당하는 표현은?', ['fabricate', 'facilitate', 'fascinate', 'fluctuate'], 'facilitate', 'facilitate = 촉진하다'),
  q('s-p08', 'phrase', '수능', '“~을 지속하다”에 해당하는 표현은?', ['sustain', 'suspect', 'surround', 'surrender'], 'sustain', 'sustain = 지속하다·유지하다'),

  q('s-c01', 'conversation', '수능', 'A: “I’m swamped this week. Can we push the deadline to Friday?” — 가장 알맞은 대답은?', ['That’s a swamp.', 'Friday works for me. Let’s do that.', 'I pushed it already.', 'No, it’s Wednesday.'], 'Friday works for me. Let’s do that.', 'swamped = 일이 매우 많은. 마감을 금요일로 미루자는 제안을 받아들입니다.'),
  q('s-c02', 'conversation', '수능', 'A: “That’s easier said than done.” — 가장 알맞은 대답은?', ['I know, but it’s worth trying.', 'It is very easy.', 'Say it again.', 'Done already?'], 'I know, but it’s worth trying.', 'easier said than done = 말은 쉬워도 하기는 어렵다.'),
  q('s-c03', 'conversation', '수능', 'A: “I’m on the fence about taking the job.” — 가장 알맞은 대답은?', ['Stand up, please.', 'What’s holding you back?', 'The fence is old.', 'Congratulations on the job.'], 'What’s holding you back?', 'on the fence = 결정을 못 내리고 있다. 망설이는 이유를 묻습니다.'),
  q('s-c04', 'conversation', '수능', 'A: “Let’s touch base next week.” — 가장 알맞은 대답은?', ['Sure, I’ll email you on Monday.', 'Yes, let’s touch it.', 'The base is closed.', 'Next week is busy.'], 'Sure, I’ll email you on Monday.', 'touch base = (짧게) 연락하다.'),
  q('s-c05', 'conversation', '수능', 'A: “You nailed it!” — 가장 알맞은 대답은?', ['Thanks! It took a few tries.', 'Where is the nail?', 'No, I didn’t.', 'I’ll nail it later.'], 'Thanks! It took a few tries.', 'nail it = 완벽하게 해내다.'),
  q('s-c06', 'conversation', '수능', 'A: “He’s a tough nut to crack.” — 가장 알맞은 대답은?', ['He doesn’t open up easily.', 'He likes nuts.', 'The nut is hard.', 'He cracked it.'], 'He doesn’t open up easily.', 'a tough nut to crack = 다루기 어려운 사람·문제'),

  q('s-g01', 'grammar', '수능', '___ the fact that he was ill, he attended the meeting.  빈칸에 알맞은 것은?', ['Despite', 'Although', 'Because', 'However'], 'Despite', 'Despite + 명사구(the fact that ~) = ~에도 불구하고'),
  q('s-g02', 'grammar', '수능', 'The phenomenon, ___ has puzzled scientists for decades, may finally be explained.  빈칸에 알맞은 것은?', ['that', 'which', 'what', 'it'], 'which', '계속적 용법의 주격 관계대명사 which 는 콤마 뒤에서 앞 문장 내용을 받습니다.'),
  q('s-g03', 'grammar', '수능', 'Not only ___ the exam, but he also won a scholarship.  빈칸에 알맞은 것은?', ['he passed', 'did he pass', 'passed he', 'he did pass'], 'did he pass', 'Not only 가 문두에 오면 도치: Not only did he pass ~'),
  q('s-g04', 'grammar', '수능', 'It is essential that every student ___ the safety rules.  빈칸에 알맞은 것은?', ['follows', 'follow', 'followed', 'following'], 'follow', 'It is essential that + 주어 + (should) 동사원형'),
  q('s-g05', 'grammar', '수능', '___ he studied harder, he would have passed.  빈칸에 알맞은 것은?', ['If', 'Had', 'Should', 'Were'], 'Had', 'Had he studied = If he had studied (가정법 과거완료 도치)'),
  q('s-g06', 'grammar', '수능', 'Each of the students ___ a book.  빈칸에 알맞은 것은?', ['have', 'has', 'are', 'were'], 'has', 'each of + 복수명사 뒤 동사는 단수(has)로 받습니다.'),
  q('s-g07', 'grammar', '수능', 'The sooner we leave, ___.  빈칸에 알맞은 것은?', ['the better', 'the best', 'better', 'we better'], 'the better', 'The sooner ~, the better … = ~할수록 더 좋다'),
  q('s-g08', 'grammar', '수능', 'She speaks English as if she ___ a native speaker.  빈칸에 알맞은 것은?', ['is', 'were', 'was being', 'be'], 'were', 'as if 뒤 가정법에서는 were 를 씁니다.'),
  q('s-g09', 'grammar', '수능', 'The novel is said ___ into ten languages.  빈칸에 알맞은 것은?', ['to translate', 'to have been translated', 'to be translating', 'translating'], 'to have been translated', 'is said to have been p.p. = ~되었다고 한다(수동·완료).'),
  q('s-g10', 'grammar', '수능', 'Only after the meeting ___ the problem.  빈칸에 알맞은 것은?', ['we understood', 'did we understand', 'we did understand', 'understood we'], 'did we understand', 'Only + 부사구가 문두에 오면 주어·동사 도치: did we understand'),

  q('s-r01', 'reading', '수능', '지문: “The invention of the printing press did more than make books cheaper. It allowed ideas to spread faster than authorities could control, and it gradually changed who could take part in public debate.”  글의 요지는?', ['Printing made books expensive.', 'Printing changed access to public debate.', 'Authorities controlled all books.', 'Debate disappeared after printing.'], 'Printing changed access to public debate.', '누가 공적 토론에 참여할 수 있는지를 바꾸었다는 것이 요지입니다.'),
  q('s-r02', 'reading', '수능', '지문: “When a forest burns, some trees release seeds only after the heat of a fire. For these trees, the fire that looks like destruction also creates the conditions for the next generation.”  이런 나무에 대해 추론할 수 있는 것은?', ['They cannot survive any fire.', 'They depend on fire for renewal.', 'They never produce seeds.', 'Fire destroys all their seeds.'], 'They depend on fire for renewal.', '불의 열이 있어야 씨를 내므로 불이 다음 세대의 조건을 만듭니다.'),
  q('s-r03', 'reading', '수능', '지문: “People often assume that more choice makes us happier. Yet studies show that too many options can make decisions slower and satisfaction lower, because we keep wondering whether another choice would have been better.”  글에서 말하는 역설은?', ['More choice always helps.', 'More choice can reduce satisfaction.', 'People never regret choices.', 'Fewer options cause confusion.'], 'More choice can reduce satisfaction.', '선택지가 많을수록 만족이 낮아질 수 있다는 역설입니다.'),
  q('s-r04', 'reading', '수능', '지문: “The company stopped measuring success only by sales and began asking customers how often they used the product. Sales had been high, but many buyers had stopped using it after a month.”  회사가 성과 측정 방식을 바꾼 이유는?', ['Customers complained about prices.', 'High sales hid low actual use.', 'The product was too cheap.', 'Sales had fallen to zero.'], 'High sales hid low actual use.', '판매는 높았지만 실제 사용은 낮았다는 사실을 알게 되었습니다.'),
  q('s-r05', 'reading', '수능', '지문: “A study found that students who explained a concept to a partner remembered it better than those who read it twice. The act of explaining forced them to notice gaps in their own understanding.”  설명하기가 도움이 된 이유는?', ['It was faster than reading.', 'It revealed what they did not understand.', 'Partners gave them answers.', 'Reading twice was too easy.'], 'It revealed what they did not understand.', '설명하는 과정에서 자신의 이해 부족을 발견하게 됩니다.'),
  q('s-r06', 'reading', '수능', '지문: “The river was straightened to prevent floods and to make shipping easier. Years later, floods became worse downstream, because the water no longer spread slowly across the fields.”  의도하지 않은 결과는?', ['Faster shipping.', 'Worse floods downstream.', 'Cleaner water.', 'More fields.'], 'Worse floods downstream.', '강을 곧게 만든 뒤 하류 홍수가 더 심해졌습니다.'),
  q('s-r07', 'reading', '수능', '지문: “Maps are never neutral. What a map chooses to show, and what it leaves out, shapes how people understand a place and what they believe matters there.”  글쓴이의 주장은?', ['Maps are always accurate.', 'Maps reflect choices about what matters.', 'Maps should show everything.', 'Maps are only for travel.'], 'Maps reflect choices about what matters.', '지도는 무엇을 보여 줄지 선택한 결과라는 것입니다.'),
  q('s-r08', 'reading', '수능', '지문: “The museum placed benches in front of one painting. Visitors stayed three times longer there than at similar paintings, and many returned to it later. The bench had changed how people looked.”  이 예가 보여 주는 것은?', ['The painting was the most famous.', 'Physical setting affects attention.', 'Benches are uncomfortable.', 'Visitors disliked the painting.'], 'Physical setting affects attention.', '벤치라는 물리적 환경이 관람 태도를 바꾸었습니다.'),
  q('s-r09', 'reading', '수능', '지문: “In a famous experiment, customers who were told a limit of twelve items tried more varieties than those told to take as many as they liked. A limit, it seems, can encourage exploration rather than restrict it.”  실험이 시사하는 것은?', ['Limits always reduce choice.', 'A limit can increase variety-seeking.', 'Customers ignore limits.', 'Variety is always better.'], 'A limit can increase variety-seeking.', '한도가 오히려 다양한 시도를 늘릴 수 있다는 결과입니다.'),
  q('s-r10', 'reading', '수능', '지문: “The old bridge was kept open for pedestrians even after the new bridge opened. Planners expected few users, but it soon became the busiest crossing in the city, used mostly for short walks.”  계획자들을 놀라게 한 것은?', ['How quickly the new bridge opened.', 'How popular the old bridge became.', 'How few pedestrians there were.', 'How short the bridge was.'], 'How popular the old bridge became.', '이용자가 적을 것으로 예상했지만 가장 붐비는 길이 되었습니다.'),
];

export const ESCAPE_CATEGORY_LABELS = {
  word: { ko: '단어', en: 'Vocabulary' },
  phrase: { ko: '숙어', en: 'Idioms & phrases' },
  conversation: { ko: '생활 회화', en: 'Everyday conversation' },
  grammar: { ko: '문법', en: 'Grammar' },
  reading: { ko: '독해', en: 'Reading' },
};

export const ESCAPE_LEVELS = ['초등', '중등', '고등', '수능'];

/** 문제은행 통계 — 화면·검수에 그대로 쓴다 */
export function questionBankStats() {
  const byLevel = {};
  const byCat = {};
  for (const item of ESCAPE_QUESTION_BANK) {
    byLevel[item.level] = (byLevel[item.level] || 0) + 1;
    byCat[item.cat] = (byCat[item.cat] || 0) + 1;
  }
  return { total: ESCAPE_QUESTION_BANK.length, byLevel, byCat };
}
