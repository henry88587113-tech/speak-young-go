/**
 * add_escape_questions.mjs — escapeQuestionBank.js 확장(초등·중등·고등·수능 각 40문항).
 * 한 번 실행하면 추가 문항이 파일에 붙고, 두 번 실행하면 중복 id 로 거부한다.
 */
import fs from 'node:fs';

const path = 'src/lib/escapeQuestionBank.js';
const src = fs.readFileSync(path, 'utf8');

const q = (id, cat, level, prompt, options, answer, why, passage = '') =>
  `  q(${JSON.stringify(id)}, ${JSON.stringify(cat)}, ${JSON.stringify(level)}, ${JSON.stringify(prompt)}, [${options
    .map((o) => JSON.stringify(o))
    .join(', ')}], ${JSON.stringify(answer)}, ${JSON.stringify(why)}${passage ? `, ${JSON.stringify(passage)}` : ''}),`;

const rows = [
  /* ───────── 초등 +40 ───────── */
  q('e2-w01', 'word', '초등', '“고양이”에 해당하는 영어 단어는?', ['dog', 'cat', 'bird', 'fish'], 'cat', 'cat = 고양이'),
  q('e2-w02', 'word', '초등', '“바나나”에 해당하는 영어 단어는?', ['apple', 'grape', 'banana', 'orange'], 'banana', 'banana = 바나나'),
  q('e2-w03', 'word', '초등', '“우유”에 해당하는 영어 단어는?', ['water', 'milk', 'juice', 'bread'], 'milk', 'milk = 우유'),
  q('e2-w04', 'word', '초등', '“책상”에 해당하는 영어 단어는?', ['chair', 'desk', 'door', 'cup'], 'desk', 'desk = 책상'),
  q('e2-w05', 'word', '초등', '“가방”에 해당하는 영어 단어는?', ['bag', 'book', 'pen', 'hat'], 'bag', 'bag = 가방'),
  q('e2-w06', 'word', '초등', '“겨울”에 해당하는 영어 단어는?', ['summer', 'spring', 'winter', 'autumn'], 'winter', 'winter = 겨울'),
  q('e2-w07', 'word', '초등', '“달리다”에 해당하는 영어 단어는?', ['run', 'sit', 'sleep', 'sing'], 'run', 'run = 달리다'),
  q('e2-w08', 'word', '초등', '“먹다”에 해당하는 영어 단어는?', ['drink', 'eat', 'read', 'sleep'], 'eat', 'eat = 먹다'),
  q('e2-w09', 'word', '초등', '“노란색”에 해당하는 영어 단어는?', ['blue', 'green', 'yellow', 'red'], 'yellow', 'yellow = 노란색'),
  q('e2-w10', 'word', '초등', '“선생님”에 해당하는 영어 단어는?', ['student', 'teacher', 'doctor', 'farmer'], 'teacher', 'teacher = 선생님'),
  q('e2-w11', 'word', '초등', '“비가 오는”에 해당하는 영어 단어는?', ['sunny', 'windy', 'snowy', 'rainy'], 'rainy', 'rainy = 비가 오는'),
  q('e2-w12', 'word', '초등', '“손”에 해당하는 영어 단어는?', ['foot', 'head', 'hand', 'eye'], 'hand', 'hand = 손'),

  q('e2-p01', 'phrase', '초등', '“옷을 입다”에 해당하는 표현은?', ['put on', 'take off', 'put down', 'put away'], 'put on', 'put on = (옷을) 입다 / take off = 벗다'),
  q('e2-p02', 'phrase', '초등', '“잃어버린 물건을 찾다”에 해당하는 표현은?', ['look at', 'look after', 'look for', 'look up'], 'look for', 'look for = 찾다'),
  q('e2-p03', 'phrase', '초등', '“불을 켜다”에 해당하는 표현은?', ['turn on', 'turn off', 'turn up', 'turn down'], 'turn on', 'turn on = 켜다 / turn off = 끄다'),
  q('e2-p04', 'phrase', '초등', '“불을 끄다”에 해당하는 표현은?', ['turn on', 'turn over', 'turn around', 'turn off'], 'turn off', 'turn off = 끄다'),
  q('e2-p05', 'phrase', '초등', '“도와주다”에 해당하는 영어 단어는?', ['hurt', 'help', 'hate', 'hide'], 'help', 'help = 돕다'),
  q('e2-p06', 'phrase', '초등', '“만나다”에 해당하는 영어 단어는?', ['miss', 'make', 'meet', 'move'], 'meet', 'meet = 만나다'),
  q('e2-p07', 'phrase', '초등', '“사다”에 해당하는 영어 단어는?', ['sell', 'buy', 'pay', 'borrow'], 'buy', 'buy = 사다 / sell = 팔다'),
  q('e2-p08', 'phrase', '초등', '“잊어버리다”에 해당하는 영어 단어는?', ['remember', 'repeat', 'forget', 'return'], 'forget', 'forget = 잊어버리다'),

  q('e2-c01', 'conversation', '초등', 'A: “What time do you get up?” — 가장 알맞은 대답은?', ['I get up at seven.', 'I am seven.', 'It is seven books.', 'I like seven.'], 'I get up at seven.', '시간을 묻는 질문에는 시각으로 답합니다.'),
  q('e2-c02', 'conversation', '초등', 'A: “Can you swim?” — 가장 알맞은 대답은?', ['Yes, I am.', 'Yes, I can.', 'Yes, I do.', 'Yes, it is.'], 'Yes, I can.', 'can 으로 묻는 질문에는 Yes, I can. 으로 답합니다.'),
  q('e2-c03', 'conversation', '초등', 'A: “Let’s go to the park.” — 가장 알맞은 대답은?', ['Sounds great!', 'You are welcome.', 'I have a park.', 'It is a park.'], 'Sounds great!', '함께 하자는 제안에는 Sounds great! 로 답합니다.'),
  q('e2-c04', 'conversation', '초등', 'A: “How’s the weather today?” — 가장 알맞은 대답은?', ['It’s Monday.', 'It’s sunny.', 'It’s five o’clock.', 'It’s my birthday.'], 'It’s sunny.', '날씨를 묻는 질문에는 날씨로 답합니다.'),
  q('e2-c05', 'conversation', '초등', 'A: “Where is my bag?” — 가장 알맞은 대답은?', ['It’s on the desk.', 'It’s a bag.', 'It’s blue today.', 'Yes, it is.'], 'It’s on the desk.', '장소를 묻는 질문에는 있는 곳으로 답합니다.'),
  q('e2-c06', 'conversation', '초등', 'A: “Nice to meet you.” — 가장 알맞은 대답은?', ['Nice to meet you, too.', 'I’m sorry.', 'See you yesterday.', 'You’re welcome.'], 'Nice to meet you, too.', '처음 만났을 때는 같은 인사로 답합니다.'),
  q('e2-c07', 'conversation', '초등', 'A: “Whose pencil is this?” — 가장 알맞은 대답은?', ['It’s a pencil.', 'It’s mine.', 'It’s on the desk.', 'It’s two.'], 'It’s mine.', '누구의 것인지 묻는 질문에는 소유를 답합니다.'),
  q('e2-c08', 'conversation', '초등', 'A: “Do you have a brother?” — 가장 알맞은 대답은?', ['Yes, I do.', 'Yes, I am.', 'Yes, I can.', 'Yes, it is.'], 'Yes, I do.', 'Do you ~? 질문에는 Yes, I do. 로 답합니다.'),

  q('e2-g01', 'grammar', '초등', 'There ___ two apples on the table.  빈칸에 알맞은 것은?', ['are', 'is', 'am', 'be'], 'are', 'two apples 는 복수라서 There are 를 씁니다.'),
  q('e2-g02', 'grammar', '초등', 'We ___ to school by bus every day.  빈칸에 알맞은 것은?', ['go', 'goes', 'going', 'went'], 'go', 'every day(매일)가 있으므로 현재형 go 를 씁니다.'),
  q('e2-g03', 'grammar', '초등', 'He ___ his homework now.  빈칸에 알맞은 것은?', ['is doing', 'do', 'does', 'did'], 'is doing', 'now(지금)가 있으므로 현재진행형 is doing 을 씁니다.'),
  q('e2-g04', 'grammar', '초등', 'I like ___ books.  빈칸에 알맞은 것은?', ['reading', 'read', 'reads', 'to reading'], 'reading', 'like 뒤에는 동명사(-ing)나 to부정사가 오며, to reading 은 틀립니다.'),
  q('e2-g05', 'grammar', '초등', 'I have ___ orange in my bag.  빈칸에 알맞은 것은?', ['an', 'a', 'the', 'two'], 'an', '모음 소리로 시작하는 orange 앞에는 an 을 씁니다.'),
  q('e2-g06', 'grammar', '초등', '___ are you sad? — Because I lost my toy.  빈칸에 알맞은 것은?', ['Why', 'What', 'Where', 'How'], 'Why', 'Because 로 이유를 말하고 있으므로 Why 가 맞습니다.'),

  q('e2-r01', 'reading', '초등', '지문: “Jinho has a red bike. He rides it to the park every Sunday.”  자전거의 색은?', ['red', 'blue', 'green', 'black'], 'red', 'a red bike 에서 색을 알 수 있습니다.'),
  q('e2-r02', 'reading', '초등', '지문: “The store is next to the bank. It opens at nine.”  가게는 몇 시에 여나요?', ['nine', 'ten', 'eight', 'seven'], 'nine', 'It opens at nine. 에서 알 수 있습니다.'),
  q('e2-r03', 'reading', '초등', '지문: “Nuri likes music. She sings in the school choir.”  Nuri가 좋아하는 것은?', ['music', 'sports', 'cooking', 'art'], 'music', 'Nuri likes music. 에서 알 수 있습니다.'),
  q('e2-r04', 'reading', '초등', '지문: “It is cold today. Wear your coat before you go out.”  밖에 나갈 때 입어야 하는 것은?', ['a coat', 'a hat', 'shoes', 'glasses'], 'a coat', 'Wear your coat 라고 했습니다.'),
  q('e2-r05', 'reading', '초등', '지문: “My father is a cook. He works in a restaurant.”  아버지는 어디에서 일하나요?', ['in a restaurant', 'in a school', 'in a bank', 'in a hospital'], 'in a restaurant', 'He works in a restaurant. 에서 알 수 있습니다.'),
  q('e2-r06', 'reading', '초등', '지문: “Sora gets up at six and runs for thirty minutes.”  Sora가 달리는 시간은?', ['thirty minutes', 'six minutes', 'one hour', 'ten minutes'], 'thirty minutes', 'runs for thirty minutes 에서 알 수 있습니다.'),

  /* ───────── 중등 +40 ───────── */
  q('m2-w01', 'word', '중등', '“발명하다”에 해당하는 영어 단어는?', ['invite', 'invent', 'invest', 'involve'], 'invent', 'invent = 발명하다'),
  q('m2-w02', 'word', '중등', '“비교하다”에 해당하는 영어 단어는?', ['complete', 'compete', 'compare', 'complain'], 'compare', 'compare = 비교하다'),
  q('m2-w03', 'word', '중등', '“공기”에 해당하는 영어 단어는?', ['air', 'earth', 'fire', 'water'], 'air', 'air = 공기'),
  q('m2-w04', 'word', '중등', '“성취하다”에 해당하는 영어 단어는?', ['arrive', 'achieve', 'avoid', 'accept'], 'achieve', 'achieve = 성취하다'),
  q('m2-w05', 'word', '중등', '“조언”에 해당하는 영어 단어는?', ['device', 'advice', 'service', 'notice'], 'advice', 'advice = 조언 (동사는 advise)'),
  q('m2-w06', 'word', '중등', '“기억하다”에 해당하는 영어 단어는?', ['remind', 'remember', 'repeat', 'refuse'], 'remember', 'remember = 기억하다 / remind = 상기시키다'),
  q('m2-w07', 'word', '중등', '“용서하다”에 해당하는 영어 단어는?', ['forget', 'forgive', 'forbid', 'follow'], 'forgive', 'forgive = 용서하다'),
  q('m2-w08', 'word', '중등', '“발달하다”에 해당하는 영어 단어는?', ['deliver', 'decide', 'develop', 'depend'], 'develop', 'develop = 발달하다·개발하다'),
  q('m2-w09', 'word', '중등', '“불필요한”에 해당하는 영어 단어는?', ['unusual', 'unnecessary', 'unhappy', 'unaware'], 'unnecessary', 'unnecessary = 불필요한'),
  q('m2-w10', 'word', '중등', '“용기”에 해당하는 영어 단어는?', ['danger', 'courage', 'anger', 'damage'], 'courage', 'courage = 용기'),

  q('m2-p01', 'phrase', '중등', '“문제를 처리하다”에 해당하는 표현은?', ['deal with', 'put up with', 'come up with', 'get along with'], 'deal with', 'deal with = 처리하다·다루다'),
  q('m2-p02', 'phrase', '중등', '“행사에 참석하다”에 해당하는 표현은?', ['take care of', 'take part in', 'take after', 'take off'], 'take part in', 'take part in = 참여하다·참석하다'),
  q('m2-p03', 'phrase', '중등', '“~을 돌려주다”에 해당하는 표현은?', ['give up', 'give in', 'give back', 'give out'], 'give back', 'give back = 돌려주다'),
  q('m2-p04', 'phrase', '중등', '“~에 의존하다”에 해당하는 표현은?', ['decide on', 'depend on', 'focus on', 'work on'], 'depend on', 'depend on = ~에 의존하다·달려 있다'),
  q('m2-p05', 'phrase', '중등', '“일정을 연기하다”에 해당하는 표현은?', ['put on', 'put up', 'put off', 'put back'], 'put off', 'put off = (일정을) 미루다·연기하다'),
  q('m2-p06', 'phrase', '중등', '“사건을 조사하다”에 해당하는 표현은?', ['look up', 'look after', 'look into', 'look for'], 'look into', 'look into = 조사하다'),
  q('m2-p07', 'phrase', '중등', '“~을 닮다”(성격·모습을)에 해당하는 표현은?', ['take after', 'take off', 'take in', 'take up'], 'take after', 'take after = (가족을) 닮다'),
  q('m2-p08', 'phrase', '중등', '“꿈이 이루어지다”에 해당하는 표현은?', ['come over', 'come out', 'come true', 'come back'], 'come true', 'come true = 실현되다·이루어지다'),

  q('m2-c01', 'conversation', '중등', 'A: “Do you mind if I open the window?” — 가장 알맞은 대답은?', ['Not at all.', 'Yes, please open it.', 'No, I opened it.', 'I don’t have a window.'], 'Not at all.', 'Do you mind ~? 에는 괜찮다는 뜻으로 Not at all. 로 답합니다.'),
  q('m2-c02', 'conversation', '중등', 'A: “Why don’t we take a break?” — 가장 알맞은 대답은?', ['Good idea. I’m tired.', 'Because we broke it.', 'No, it’s a break.', 'I don’t know why.'], 'Good idea. I’m tired.', '제안에는 Good idea. 로 받아들입니다.'),
  q('m2-c03', 'conversation', '중등', 'A: “Could you tell me where the station is?” — 가장 알맞은 대답은?', ['Go straight and turn left.', 'The station is very big.', 'I went there yesterday.', 'No, thank you.'], 'Go straight and turn left.', '길을 묻는 질문에는 가는 방법으로 답합니다.'),
  q('m2-c04', 'conversation', '중등', 'A: “I’m going to Busan this weekend.” — 가장 알맞은 대답은?', ['Have a nice trip!', 'I’m sorry to hear that.', 'It’s my birthday.', 'Nice to meet you.'], 'Have a nice trip!', '여행을 떠난다는 말에는 Have a nice trip! 으로 답합니다.'),
  q('m2-c05', 'conversation', '중등', 'A: “What’s the matter?” — 가장 알맞은 대답은?', ['I have a headache.', 'It’s a matter.', 'I’m from Canada.', 'Yes, it matters.'], 'I have a headache.', '안 좋아 보이는 사람에게 상태를 묻고, 아픈 곳을 답합니다.'),
  q('m2-c06', 'conversation', '중등', 'A: “Let me help you with that.” — 가장 알맞은 대답은?', ['Thanks, that would be great.', 'No, I’m helping.', 'You are welcome.', 'Let’s help.'], 'Thanks, that would be great.', '도움을 주겠다는 말에는 고맙다고 답합니다.'),
  q('m2-c07', 'conversation', '중등', 'A: “How far is it from here?” — 가장 알맞은 대답은?', ['About ten minutes on foot.', 'It’s ten years old.', 'I’m fine, thanks.', 'Ten books.'], 'About ten minutes on foot.', '거리를 묻는 질문에는 걸리는 시간이나 거리로 답합니다.'),
  q('m2-c08', 'conversation', '중등', 'A: “Would you like to join us for dinner?” — 가장 알맞은 대답은?', ['I’d love to.', 'Yes, I joined.', 'No, I don’t like dinner.', 'Dinner is at six.'], 'I’d love to.', '초대에는 I’d love to. 로 흔쾌히 답합니다.'),

  q('m2-g01', 'grammar', '중등', 'She is the girl ___ won the contest.  빈칸에 알맞은 것은?', ['who', 'which', 'whose', 'where'], 'who', '사람 선행사 뒤 주격 관계대명사는 who 입니다.'),
  q('m2-g02', 'grammar', '중등', 'I have ___ my homework already.  빈칸에 알맞은 것은?', ['finished', 'finish', 'finishing', 'to finish'], 'finished', 'have + 과거분사(현재완료)라서 finished 입니다.'),
  q('m2-g03', 'grammar', '중등', 'He is taller ___ his brother.  빈칸에 알맞은 것은?', ['than', 'then', 'that', 'as'], 'than', '비교급 뒤에는 than 을 씁니다.'),
  q('m2-g04', 'grammar', '중등', 'We were ___ dinner when the phone rang.  빈칸에 알맞은 것은?', ['having', 'have', 'has', 'had'], 'having', 'were + -ing 과거진행형입니다.'),
  q('m2-g05', 'grammar', '중등', 'If I ___ you, I would apologize.  빈칸에 알맞은 것은?', ['were', 'am', 'is', 'be'], 'were', '가정법 과거에서는 주어와 관계없이 were 를 씁니다.'),
  q('m2-g06', 'grammar', '중등', 'The window ___ by the boy.  빈칸에 알맞은 것은?', ['was broken', 'broke', 'breaks', 'breaking'], 'was broken', '창문은 깨지는 대상이므로 수동태 was broken 입니다.'),
  q('m2-g07', 'grammar', '중등', 'There ___ a lot of people at the concert.  빈칸에 알맞은 것은?', ['were', 'was', 'is', 'has'], 'were', 'a lot of people 은 복수라서 were 를 씁니다.'),
  q('m2-g08', 'grammar', '중등', 'He asked me ___ I liked the movie.  빈칸에 알맞은 것은?', ['if', 'that', 'what', 'which'], 'if', '예·아니오로 답하는 간접의문문에는 if 를 씁니다.'),

  q('m2-r01', 'reading', '중등', '지문: “The new library opens at 9 a.m. and closes at 6 p.m. It is closed on Mondays.”  도서관이 쉬는 날은?', ['Mondays', 'Sundays', 'Saturdays', 'Fridays'], 'Mondays', 'It is closed on Mondays. 에서 알 수 있습니다.'),
  q('m2-r02', 'reading', '중등', '지문: “Many students walk to school because it is only ten minutes away. Walking also helps them stay healthy.”  학생들이 걸어서 학교에 가는 이유는?', ['It is close and keeps them healthy.', 'The bus is always late.', 'They live far from school.', 'School asks them to run.'], 'It is close and keeps them healthy.', '가깝고 건강에도 좋다는 두 가지 이유가 나옵니다.'),
  q('m2-r03', 'reading', '중등', '지문: “Minji lost her umbrella on the bus. She called the bus company, and they found it the next day.”  Minji에게 무슨 일이 있었나요?', ['She got her umbrella back.', 'She bought a new umbrella.', 'She lost her bag.', 'The bus company lost it.'], 'She got her umbrella back.', '다음 날 회사가 우산을 찾아 주었습니다.'),
  q('m2-r04', 'reading', '중등', '지문: “Eating breakfast helps students focus in class. Skipping it can make them tired before lunch.”  글의 내용과 같은 것은?', ['Breakfast helps students focus.', 'Skipping breakfast gives energy.', 'Students should skip lunch.', 'Breakfast makes students tired.'], 'Breakfast helps students focus.', '첫 문장에서 아침 식사가 집중을 돕는다고 했습니다.'),
  q('m2-r05', 'reading', '중등', '지문: “The museum is free for children under 12, but adults pay 5,000 won.”  어른은 입장료를 얼마 내나요?', ['5,000 won', 'Nothing', '12,000 won', '500 won'], '5,000 won', 'adults pay 5,000 won 에서 알 수 있습니다.'),
  q('m2-r06', 'reading', '중등', '지문: “Jisu practices the violin for an hour every day. She wants to play in the school orchestra next year.”  Jisu가 연습하는 이유는?', ['to join the school orchestra', 'to become a teacher', 'to sell her violin', 'to win a running race'], 'to join the school orchestra', '내년에 학교 오케스트라에서 연주하고 싶다고 했습니다.'),

  /* ───────── 고등 +40 ───────── */
  q('h2-w01', 'word', '고등', '“명확하게 하다”에 해당하는 영어 단어는?', ['classify', 'clarify', 'certify', 'calculate'], 'clarify', 'clarify = 명확하게 하다'),
  q('h2-w02', 'word', '고등', '“간결한”에 해당하는 영어 단어는?', ['concrete', 'concise', 'complex', 'conscious'], 'concise', 'concise = 간결한'),
  q('h2-w03', 'word', '고등', '“예측하다”에 해당하는 영어 단어는?', ['prevent', 'predict', 'protest', 'proceed'], 'predict', 'predict = 예측하다'),
  q('h2-w04', 'word', '고등', '“입증하다”에 해당하는 영어 단어는?', ['dominate', 'demonstrate', 'dedicate', 'decorate'], 'demonstrate', 'demonstrate = 입증하다·시연하다'),
  q('h2-w05', 'word', '고등', '“선호하다”에 해당하는 영어 단어는?', ['refer', 'prefer', 'prepare', 'prevent'], 'prefer', 'prefer = 선호하다'),
  q('h2-w06', 'word', '고등', '“적응하다”에 해당하는 영어 단어는?', ['adopt', 'adapt', 'accept', 'admit'], 'adapt', 'adapt = 적응하다 (adopt = 채택하다)'),
  q('h2-w07', 'word', '고등', '“평가하다”에 해당하는 영어 단어는?', ['evacuate', 'evaluate', 'evaporate', 'elevate'], 'evaluate', 'evaluate = 평가하다'),
  q('h2-w08', 'word', '고등', '“갈등”에 해당하는 영어 단어는?', ['context', 'conflict', 'contract', 'contact'], 'conflict', 'conflict = 갈등·충돌'),
  q('h2-w09', 'word', '고등', '“확신하는”에 해당하는 영어 단어는?', ['confident', 'convenient', 'confused', 'curious'], 'confident', 'confident = 확신하는·자신감 있는'),
  q('h2-w10', 'word', '고등', '“상당한”에 해당하는 영어 단어는?', ['considerate', 'considerable', 'conservative', 'consecutive'], 'considerable', 'considerable = 상당한 (considerate = 사려 깊은)'),

  q('h2-p01', 'phrase', '고등', '“~을 명심하다”에 해당하는 표현은?', ['keep in touch', 'keep in mind', 'keep track of', 'keep up with'], 'keep in mind', 'keep in mind = 명심하다'),
  q('h2-p02', 'phrase', '고등', '“~을 견디다·참다”에 해당하는 표현은?', ['put off', 'put away', 'put up with', 'put out'], 'put up with', 'put up with = 참고 견디다'),
  q('h2-p03', 'phrase', '고등', '“~을 생각해내다”에 해당하는 표현은?', ['come down with', 'come across', 'come up with', 'come up to'], 'come up with', 'come up with = (아이디어를) 생각해내다'),
  q('h2-p04', 'phrase', '고등', '“~에 반대하다”에 해당하는 표현은?', ['be opposed to', 'be exposed to', 'be addicted to', 'be dedicated to'], 'be opposed to', 'be opposed to = 반대하다'),
  q('h2-p05', 'phrase', '고등', '“~에 익숙하지 않은”에 해당하는 표현은?', ['be famous for', 'be unfamiliar with', 'be responsible for', 'be satisfied with'], 'be unfamiliar with', 'be unfamiliar with = ~에 익숙하지 않다'),
  q('h2-p06', 'phrase', '고등', '“~을 초래하다”에 해당하는 표현은?', ['result in', 'result from', 'run into', 'look into'], 'result in', 'result in = ~을 초래하다 (result from = ~에서 비롯되다)'),
  q('h2-p07', 'phrase', '고등', '“~을 강조하다”에 해당하는 표현은?', ['lay stress on', 'lay off', 'lay out', 'lay aside'], 'lay stress on', 'lay stress on = ~을 강조하다'),
  q('h2-p08', 'phrase', '고등', '“~을 대비하다”에 해당하는 표현은?', ['prepare for', 'provide for', 'stand for', 'account for'], 'prepare for', 'prepare for = ~에 대비하다'),

  q('h2-c01', 'conversation', '고등', 'A: “I’m afraid I have to cancel our lunch.” — 가장 알맞은 대답은?', ['No problem. Let’s reschedule.', 'I’m afraid, too.', 'You must be hungry.', 'Lunch is at noon.'], 'No problem. Let’s reschedule.', '약속을 취소한다는 말에는 괜찮다고 답하고 새 일정을 제안합니다.'),
  q('h2-c02', 'conversation', '고등', 'A: “Would you mind if I turned up the music?” — 가장 알맞은 대답은?', ['Go ahead. I like this song.', 'Yes, please do.', 'No, I turned it.', 'The music is loud.'], 'Go ahead. I like this song.', 'Would you mind if ~? 에는 괜찮다는 뜻으로 Go ahead. 로 답합니다.'),
  q('h2-c03', 'conversation', '고등', 'A: “I can’t thank you enough.” — 가장 알맞은 대답은?', ['Don’t mention it. It was nothing.', 'You can’t thank me.', 'Thanks a lot, too.', 'No, you can’t.'], 'Don’t mention it. It was nothing.', '고마움을 전하는 말에는 Don’t mention it. 으로 답합니다.'),
  q('h2-c04', 'conversation', '고등', 'A: “How did the interview go?” — 가장 알맞은 대답은?', ['It went well, thanks for asking.', 'It goes to school.', 'I interviewed him.', 'Yes, it is going.'], 'It went well, thanks for asking.', '면접이 어땠는지 묻는 질문에는 결과로 답합니다.'),
  q('h2-c05', 'conversation', '고등', 'A: “Long time no see!” — 가장 알맞은 대답은?', ['Yeah, it’s been ages.', 'I saw you long ago.', 'No, I can’t see.', 'Time is long.'], 'Yeah, it’s been ages.', '오랜만에 만났을 때 쓰는 인사입니다.'),
  q('h2-c06', 'conversation', '고등', 'A: “I’m not sure this is the right way.” — 가장 알맞은 대답은?', ['Let’s check the map.', 'The way is right.', 'This is a map.', 'I have a right.'], 'Let’s check the map.', '길이 맞는지 확신하지 못할 때는 지도를 확인하자고 제안합니다.'),

  q('h2-g01', 'grammar', '고등', 'The more carefully you read, ___ mistakes you will make.  빈칸에 알맞은 것은?', ['the fewer', 'fewer', 'the fewest', 'the less'], 'the fewer', 'The 비교급 ~, the 비교급 … 구문이고 mistakes 가 복수라 the fewer 입니다.'),
  q('h2-g02', 'grammar', '고등', '___ it rain tomorrow, the event will be canceled.  빈칸에 알맞은 것은?', ['Should', 'Would', 'Were', 'Had'], 'Should', 'Should it rain = If it should rain 의 도치 표현입니다.'),
  q('h2-g03', 'grammar', '고등', 'The book, ___ was published in 1990, is still popular.  빈칸에 알맞은 것은?', ['which', 'that', 'what', 'who'], 'which', '콤마 뒤 계속적 용법의 주격 관계대명사는 which 이며 that 은 쓰지 않습니다.'),
  q('h2-g04', 'grammar', '고등', 'She insisted that the report ___ by Friday.  빈칸에 알맞은 것은?', ['be submitted', 'is submitted', 'was submitted', 'submits'], 'be submitted', 'insist that + 주어 + (should) be p.p. 형태입니다.'),
  q('h2-g05', 'grammar', '고등', 'Hardly had she left ___ the phone rang.  빈칸에 알맞은 것은?', ['when', 'than', 'then', 'that'], 'when', 'Hardly ~ when … = ~하자마자 …했다'),
  q('h2-g06', 'grammar', '고등', 'It is ___ that he will win the race.  빈칸에 알맞은 것은?', ['likely', 'like', 'alike', 'likelihood'], 'likely', 'It is likely that ~ = ~할 것 같다. 형용사 likely 가 필요합니다.'),
  q('h2-g07', 'grammar', '고등', '___ from the top of the hill, the town looks small.  빈칸에 알맞은 것은?', ['Seen', 'Seeing', 'To see', 'See'], 'Seen', '마을은 보이는 대상이므로 수동의 분사구문 Seen 입니다.'),
  q('h2-g08', 'grammar', '고등', 'He speaks English ___ he were a native speaker.  빈칸에 알맞은 것은?', ['as if', 'even if', 'in case', 'so that'], 'as if', 'as if + 가정법 were 로 “마치 ~인 것처럼”을 나타냅니다.'),

  q('h2-r01', 'reading', '고등', '지문: “The city replaced its old streetlights with LED bulbs. Energy use for lighting fell by half, and the city saved money on electricity.”  이 교체의 결과는?', ['Lighting used less energy.', 'The city built new roads.', 'Electricity became more expensive.', 'The bulbs were removed.'], 'Lighting used less energy.', '조명 에너지 사용이 절반으로 줄었다고 했습니다.'),
  q('h2-r02', 'reading', '고등', '지문: “Volunteers planted trees along the river. Two years later, the water was cleaner and more birds returned to the area.”  나무를 심은 뒤 일어난 일은?', ['More birds came back.', 'The river dried up.', 'Volunteers left the city.', 'Trees were cut down.'], 'More birds came back.', 'more birds returned to the area 에서 알 수 있습니다.'),
  q('h2-r03', 'reading', '고등', '지문: “Students who took notes by hand remembered more than those who typed, perhaps because handwriting slowed them down enough to think about what mattered.”  이 결과를 설명할 수 있는 것은?', ['Handwriting gave time to think.', 'Typing is always better.', 'Notes are not needed.', 'Students typed too slowly.'], 'Handwriting gave time to think.', '손으로 쓰면 속도가 느려져 생각할 시간이 생긴다고 했습니다.'),
  q('h2-r04', 'reading', '고등', '지문: “The café gives a discount to customers who bring their own cups. The owner says the goal is to reduce waste, not to attract more customers.”  사장의 목적은?', ['to reduce waste', 'to sell more coffee', 'to raise prices', 'to hire more staff'], 'to reduce waste', 'the goal is to reduce waste 에서 알 수 있습니다.'),
  q('h2-r05', 'reading', '고등', '지문: “A survey found that most workers check email before breakfast. The researchers warn that this habit keeps work stress present from the very start of the day.”  연구진이 경고하는 것은?', ['Work stress starts early in the day.', 'Breakfast is unhealthy.', 'Email is not useful.', 'Workers sleep too much.'], 'Work stress starts early in the day.', '하루가 시작될 때부터 업무 스트레스가 이어진다고 경고합니다.'),
  q('h2-r06', 'reading', '고등', '지문: “The old factory was turned into an art center. Local artists rent studios there, and the city holds free concerts in the main hall.”  본관 홀에서는 무엇을 하나요?', ['free concerts', 'office work', 'factory work', 'library reading'], 'free concerts', 'the city holds free concerts in the main hall 에서 알 수 있습니다.'),
  q('h2-r07', 'reading', '고등', '지문: “Some plants close their leaves when they are touched. Scientists believe this may protect them from insects.”  잎이 닫히는 이유로 추정되는 것은?', ['to protect against insects', 'to catch rain', 'to grow faster', 'to make seeds'], 'to protect against insects', 'this may protect them from insects 라고 했습니다.'),
  q('h2-r08', 'reading', '고등', '지문: “Instead of telling children to read more, the library let them choose any book, including comics. Over a year, the number of books borrowed doubled.”  대출이 늘어난 이유는?', ['Allowing children to choose freely', 'Banning comic books', 'Longer opening hours', 'Buying new computers'], 'Allowing children to choose freely', '아이들이 직접 고르게 한 것이 변화의 원인입니다.'),

  /* ───────── 수능 +40 ───────── */
  q('s2-w01', 'word', '수능', '“모순”에 해당하는 영어 단어는?', ['contribution', 'contradiction', 'construction', 'convention'], 'contradiction', 'contradiction = 모순'),
  q('s2-w02', 'word', '수능', '“미묘한”에 해당하는 영어 단어는?', ['stable', 'subtle', 'sturdy', 'sudden'], 'subtle', 'subtle = 미묘한'),
  q('s2-w03', 'word', '수능', '“배제하다”에 해당하는 영어 단어는?', ['conclude', 'exclude', 'include', 'excuse'], 'exclude', 'exclude = 배제하다·제외하다'),
  q('s2-w04', 'word', '수능', '“명성”에 해당하는 영어 단어는?', ['reputation', 'resolution', 'restriction', 'reservation'], 'reputation', 'reputation = 명성·평판'),
  q('s2-w05', 'word', '수능', '“취약한”에 해당하는 영어 단어는?', ['valuable', 'vulnerable', 'variable', 'visible'], 'vulnerable', 'vulnerable = 취약한'),
  q('s2-w06', 'word', '수능', '“정당화하다”에 해당하는 영어 단어는?', ['modify', 'justify', 'magnify', 'multiply'], 'justify', 'justify = 정당화하다'),
  q('s2-w07', 'word', '수능', '“억제하다”에 해당하는 영어 단어는?', ['restore', 'retain', 'restrain', 'resist'], 'restrain', 'restrain = 억제하다·제지하다'),
  q('s2-w08', 'word', '수능', '“불확실성”에 해당하는 영어 단어는?', ['uniformity', 'uncertainty', 'unity', 'utility'], 'uncertainty', 'uncertainty = 불확실성'),
  q('s2-w09', 'word', '수능', '“훼손하다·약화시키다”에 해당하는 영어 단어는?', ['understand', 'undermine', 'undertake', 'underline'], 'undermine', 'undermine = (기반을) 약화시키다·훼손하다'),
  q('s2-w10', 'word', '수능', '“보편적인”에 해당하는 영어 단어는?', ['unusual', 'universal', 'urban', 'urgent'], 'universal', 'universal = 보편적인'),

  q('s2-p01', 'phrase', '수능', '“~에 기인하다”에 해당하는 표현은?', ['be attached to', 'be attributed to', 'be accustomed to', 'be applied to'], 'be attributed to', 'be attributed to = ~에 기인하다'),
  q('s2-p02', 'phrase', '수능', '“~의 대상이 되다”에 해당하는 표현은?', ['be subject to', 'be ready for', 'be sorry for', 'be useful for'], 'be subject to', 'be subject to = ~의 대상이 되다·~을 받다'),
  q('s2-p03', 'phrase', '수능', '“~에 앞서”에 해당하는 표현은?', ['due to', 'thanks to', 'prior to', 'contrary to'], 'prior to', 'prior to = ~에 앞서'),
  q('s2-p04', 'phrase', '수능', '“~에 부합하다”에 해당하는 표현은?', ['confer with', 'conform to', 'conflict with', 'consent to'], 'conform to', 'conform to = ~에 부합하다·따르다'),
  q('s2-p05', 'phrase', '수능', '“~을 초래하다”에 해당하는 표현은?', ['bring about', 'bring up', 'bring out', 'bring in'], 'bring about', 'bring about = ~을 초래하다'),
  q('s2-p06', 'phrase', '수능', '“예를 들면”에 해당하는 표현은?', ['in advance', 'for instance', 'at random', 'by chance'], 'for instance', 'for instance = 예를 들면'),

  q('s2-c01', 'conversation', '수능', 'A: “Let’s not beat around the bush.” — 가장 알맞은 대답은?', ['Okay, I’ll get to the point.', 'The bush is in the garden.', 'Let’s beat it later.', 'I like walking.'], 'Okay, I’ll get to the point.', 'beat around the bush = 요점을 피해 말하다. 바로 본론으로 가겠다고 답합니다.'),
  q('s2-c02', 'conversation', '수능', 'A: “I’m swamped, so I’ll have to take a rain check.” — 가장 알맞은 대답은?', ['No problem. Let’s do it another time.', 'It isn’t raining.', 'I’ll bring an umbrella.', 'The check is in the mail.'], 'No problem. Let’s do it another time.', 'take a rain check = 다음으로 미루다.'),
  q('s2-c03', 'conversation', '수능', 'A: “That’s beside the point.” — 가장 알맞은 대답은?', ['Sorry, I’ll focus on the main issue.', 'The point is sharp.', 'I agree with the point.', 'Let’s go beside it.'], 'Sorry, I’ll focus on the main issue.', 'beside the point = 요점에서 벗어난.'),
  q('s2-c04', 'conversation', '수능', 'A: “Could you walk me through the process?” — 가장 알맞은 대답은?', ['Sure, step by step.', 'I walk every day.', 'The process is long.', 'You can walk faster.'], 'Sure, step by step.', 'walk someone through = 하나하나 설명하다.'),
  q('s2-c05', 'conversation', '수능', 'A: “We’re on the same page, then.” — 가장 알맞은 대답은?', ['Yes, we agree on the plan.', 'We read the same book.', 'The page is blank.', 'No, I’m on page two.'], 'Yes, we agree on the plan.', 'on the same page = 같은 생각이다.'),
  q('s2-c06', 'conversation', '수능', 'A: “I’ll keep you posted.” — 가장 알맞은 대답은?', ['Thanks, let me know when you hear more.', 'I’ll post it myself.', 'The post office is closed.', 'Keep it in the box.'], 'Thanks, let me know when you hear more.', 'keep someone posted = 계속 알려 주다.'),

  q('s2-g01', 'grammar', '수능', '___ in a hurry, he forgot his keys.  빈칸에 알맞은 것은?', ['Being', 'Been', 'Be', 'To be'], 'Being', '주절 주어 he 가 서두르는 주체이므로 능동의 분사구문 Being 입니다.'),
  q('s2-g02', 'grammar', '수능', 'The theory ___ by many scientists over the years.  빈칸에 알맞은 것은?', ['has been tested', 'have been tested', 'has tested', 'is testing'], 'has been tested', '단수 주어 The theory + 현재완료 수동 has been tested 입니다.'),
  q('s2-g03', 'grammar', '수능', '___ you study, you will fail.  빈칸에 알맞은 것은?', ['Unless', 'If', 'Although', 'Because'], 'Unless', 'Unless = If not. 공부하지 않으면 떨어진다는 뜻입니다.'),
  q('s2-g04', 'grammar', '수능', 'No matter ___ hard he tried, he could not find it.  빈칸에 알맞은 것은?', ['how', 'what', 'which', 'who'], 'how', 'No matter how + 형용사/부사 = 아무리 ~해도'),
  q('s2-g05', 'grammar', '수능', 'So difficult ___ the exam that many students gave up.  빈칸에 알맞은 것은?', ['was', 'it was', 'is', 'were'], 'was', 'So + 형용사가 문두에 오면 주어·동사가 도치되어 was the exam 이 됩니다.'),
  q('s2-g06', 'grammar', '수능', 'The project, ___ completion took two years, was finally approved.  빈칸에 알맞은 것은?', ['whose', 'which', 'that', 'what'], 'whose', '소유격 관계대명사 whose 가 completion 앞에 옵니다.'),
  q('s2-g07', 'grammar', '수능', 'He would rather have stayed home than ___ out in the rain.  빈칸에 알맞은 것은?', ['go', 'went', 'going', 'to go'], 'go', 'would rather A than B 에서 A·B 는 같은 형태로 맞춥니다(than go).'),
  q('s2-g08', 'grammar', '수능', 'Not until the next morning ___ the truth.  빈칸에 알맞은 것은?', ['did she learn', 'she learned', 'she did learn', 'learned she'], 'did she learn', 'Not until 이 문두에 오면 주절이 도치됩니다.'),

  q('s2-r01', 'reading', '수능', '지문: “Companies often measure productivity by hours worked. Yet a shorter workday can produce the same output, because tired workers make more errors and need more time to fix them.”  글의 요지는?', ['Shorter hours can be as productive as long ones.', 'Longer hours always raise output.', 'Errors are impossible to fix.', 'Workers prefer long hours.'], 'Shorter hours can be as productive as long ones.', '짧게 일해도 같은 성과가 날 수 있다는 것이 요지입니다.'),
  q('s2-r02', 'reading', '수능', '지문: “When a language dies, knowledge of local plants and medicines often disappears with it. Linguists argue that saving a language is also saving a way of knowing the world.”  글쓴이의 주장은?', ['Language loss also means losing knowledge.', 'Plants are more important than language.', 'Linguists study plants only.', 'Languages should be left alone.'], 'Language loss also means losing knowledge.', '언어를 지키는 것이 세계를 아는 방식을 지키는 일이라는 주장입니다.'),
  q('s2-r03', 'reading', '수능', '지문: “Ads rarely tell us what we already know. They work by making us compare what we have with what others seem to have.”  광고가 작동하는 방식은?', ['They make us compare ourselves with others.', 'They explain product facts.', 'They are always honest.', 'They stop us from buying.'], 'They make us compare ourselves with others.', '다른 사람과 비교하게 만든다는 설명입니다.'),
  q('s2-r04', 'reading', '수능', '지문: “The first year of a new job is often the hardest, not because the work is difficult, but because you do not yet know whom to ask for help.”  첫해가 힘든 이유는?', ['You do not know who can help you.', 'The work is always too hard.', 'Your salary is low.', 'The office is far away.'], 'You do not know who can help you.', 'not because the work is difficult, but because ~ 구문에서 이유를 알 수 있습니다.'),
  q('s2-r05', 'reading', '수능', '지문: “Some cities are replacing parking spaces with small parks. Shop owners worry about losing customers, but studies show sales often rise because more people walk by.”  이 글에서 알 수 있는 것은?', ['Sales can rise even after parking is lost.', 'Shops close in every case.', 'Parks reduce walking.', 'Owners always lose customers.'], 'Sales can rise even after parking is lost.', '주차 공간이 줄어도 매출이 오르는 경우가 있다고 했습니다.'),
  q('s2-r06', 'reading', '수능', '지문: “A teacher asked students to explain a wrong answer instead of simply correcting it. Students who explained their mistakes were less likely to repeat them.”  설명하게 한 결과는?', ['Explaining mistakes reduced repetition.', 'Correcting answers was useless.', 'Students preferred simpler tests.', 'Teachers should stop giving feedback.'], 'Explaining mistakes reduced repetition.', '같은 실수를 되풀이할 가능성이 줄었다고 했습니다.'),
  q('s2-r07', 'reading', '수능', '지문: “Wind and solar power produce no fuel cost, but they depend on weather. This is why storage and backup power are as important as the generators themselves.”  글의 함의는?', ['Reliable power needs storage and backup.', 'Weather does not matter.', 'Fuel costs are the main issue.', 'Solar power is always available.'], 'Reliable power needs storage and backup.', '저장과 예비 전력이 발전기만큼 중요하다는 뜻입니다.'),
  q('s2-r08', 'reading', '수능', '지문: “In a study, people who wrote down three good things each week felt happier after a month. The effect came from noticing, not from the events themselves.”  효과의 원천은?', ['Noticing good things', 'Changing events', 'Writing longer letters', 'Talking to more people'], 'Noticing good things', 'not from the events themselves, but from noticing 이라는 구조입니다.'),
  q('s2-r09', 'reading', '수능', '지문: “Old buildings are often cheaper to keep than to replace, but they can cost more to heat. The decision depends on what a city values.”  결정의 기준은?', ['What a city values', 'The age of residents', 'The price of heating alone', 'The number of new buildings'], 'What a city values', 'The decision depends on what a city values. 에서 알 수 있습니다.'),
  q('s2-r10', 'reading', '수능', '지문: “Firms that share failure openly tend to learn faster than those that hide it. Hiding protects reputations for a while, but it also hides the lessons.”  글쓴이의 주장은?', ['Sharing failure helps learning.', 'Hiding failures has no cost.', 'Reputation is the only goal.', 'Firms should ignore failures.'], 'Sharing failure helps learning.', '실패를 공유하는 회사가 더 빨리 배운다는 주장입니다.'),
];

const marker = '];\n\nexport const ESCAPE_CATEGORY_LABELS';
if (!src.includes(marker)) throw new Error('삽입 위치를 찾지 못했습니다');
if (src.includes("'e2-w01'")) throw new Error('이미 추가된 파일입니다');

const insert = "\n  /* ───────────────────── 2026-12-14 추가 (각 레벨 40문항) ───────────────────── */\n" + rows.join('\n') + '\n';
const out = src.replace(marker, insert + '];\n\nexport const ESCAPE_CATEGORY_LABELS');
fs.writeFileSync(path, out);
console.log('추가 문항:', rows.length, '/ 총:', (out.match(/\n  q\(/g) || []).length + 1);
