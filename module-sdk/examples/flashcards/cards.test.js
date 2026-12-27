import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { addCards, addHalf, asks, cardsIn, deckText, editCard, editIn, findPairs, finish, fromText, halfText, hash, parse, scriptOf, startOf, topicsOf, toText } from './cards.js';

const pairs = (cards) => cards.map((c) => [c.front, c.back, c.both]);

describe('reading a block', () => {
  it('reads cards, one a line, and both ways with three colons', () => {
    expect(pairs(parse('bonjour :: hello\n- le chat ::: the cat\n\n').cards)).toEqual([
      ['bonjour', 'hello', false],
      ['le chat', 'the cat', true],
    ]);
  });
  it('splits at the first separator, and rather at one with spaces around it', () => {
    expect(pairs(parse('a::b\nstd::vector :: a list\na :: b :: c\nx ::y').cards)).toEqual([
      ['a', 'b', false],
      ['std::vector', 'a list', false],
      ['a', 'b :: c', false],
      ['x', 'y', false],
    ]);
  });
  it('takes full-width colons, as Japanese and Chinese keyboards type them', () => {
    expect(pairs(parse('犬：：いぬ\n猫 ：：： ねこ\n问：谁？\n答：我').cards)).toEqual([
      ['犬', 'いぬ', false],
      ['猫', 'ねこ', true],
      ['谁？', '我', false],
    ]);
  });
  it('reads longer cards up to an empty line or the next question', () => {
    expect(pairs(parse('Q: What is\na haiku?\nA: Three lines:\n5, 7 and 5 :: syllables\n\na :: b\nQ: one\nA: 1\nQ: two\nA: 2').cards)).toEqual([
      ['What is\na haiku?', 'Three lines:\n5, 7 and 5 :: syllables', false],
      ['a', 'b', false],
      ['one', '1', false],
      ['two', '2', false],
    ]);
  });
  it('takes Q, A and signs as fronts', () => {
    expect(pairs(parse('Q :: Quebec\nA::Alpha\n問 ::: question\n答：：answer\n- :: minus\n+ :: plus\nQ: what?\nA: :q!').cards)).toEqual([
      ['Q', 'Quebec', false],
      ['A', 'Alpha', false],
      ['問', 'question', true],
      ['答', 'answer', false],
      ['-', 'minus', false],
      ['+', 'plus', false],
      ['what?', ':q!', false],
    ]);
  });
  it('says which lines are not cards', () => {
    expect(parse('hello\n:: b\na ::\nQ: no answer\n\nx :: y').odd).toEqual(['hello', ':: b', 'a ::', 'Q: no answer']);
  });
});

describe('blocks in a note', () => {
  const block = (text) => `\`\`\`flashcards\n${text}\n\`\`\``;
  it('finds every flashcards block, and nothing in other code', () => {
    const note = ['# Words', block('a :: b'), '```js\nc :: d\n```', '~~~flashcards\ne :: f\n~~~', '````\n```flashcards\ng :: h\n```\n````', 'i :: j'].join('\n');
    expect(cardsIn(note).map((c) => c.front)).toEqual(['a', 'e']);
  });
  it('finds blocks in quotes and lists, and one that was never closed', () => {
    expect(cardsIn('> ```flashcards\n> a :: b\n> ```').map((c) => c.front)).toEqual(['a']);
    expect(cardsIn('- ```flashcards\n  a :: b\n  ```\n- c :: d').map((c) => c.front)).toEqual(['a']);
    expect(cardsIn('```flashcards\na :: b').map((c) => c.front)).toEqual(['a']);
  });
  it('takes off the marks of the quote around a block, no others', () => {
    expect(cardsIn(block('> :: greater than\n>= :: at least')).map((c) => c.front)).toEqual(['>', '>=']);
    expect(cardsIn('> ```flashcards\n> > :: greater than\n> a :: b\n> ```').map((c) => c.front)).toEqual(['>', 'a']);
  });
  it('is quick with long odd lines', () => {
    const start = performance.now();
    for (const line of [`${'~'.repeat(50_000)}\``, `\`\`\`${'x'.repeat(100_000)}\`\`\``, '> '.repeat(50_000), ' '.repeat(100_000) + 'x', 'a '.repeat(50_000), ':'.repeat(50_000)]) {
      cardsIn(line);
      cardsIn(block(line));
      findPairs(line);
      fromText(line);
    }
    expect(performance.now() - start).toBeLessThan(1500);
  });
  it('is quick with odd blocks, whoever wrote them', () => {
    const start = performance.now();
    const all = (text) => asks(cardsIn(text), 'both');
    for (const line of [`{{${'x'.repeat(200_000)}`, '{{c1::'.repeat(30_000), '{{a}} '.repeat(20_000), `{{a}} ${'`'.repeat(6400)}${'x'.repeat(6400)} :: b`, `[${'漢'.repeat(100_000)} :: a`, `${'漢'.repeat(100_000)}[あ :: a`]) all(block(line));
    all(block('a::b\n'.repeat(20_000)));
    all('```flashcards\n# x\n```\n'.repeat(8000));
    all(`# a${' '.repeat(100_000)}b\n${block('a :: b')}`);
    all(`# ${'['.repeat(100_000)}\n${block('a :: b')}`);
    all(block(`Q: x\n${'a\n'.repeat(200_000)}`));
    addCards(block('a\n'.repeat(200_000)), [{ front: 'a', back: 'b' }]);
    expect(performance.now() - start).toBeLessThan(2500);
    expect(parse('{{a}} '.repeat(60))).toEqual({ cards: [], odd: ['{{a}} '.repeat(60).trim()] });
  });
  it('copes with an empty note', () => {
    expect(cardsIn('')).toEqual([]);
    expect(cardsIn(null)).toEqual([]);
  });
});

describe('what is asked', () => {
  it('asks forwards first, then backwards', () => {
    const list = asks([{ front: 'a', back: 'b', both: true }, { front: 'c', back: 'd', both: true }]);
    expect(list.map((a) => [a.question, a.answer, a.reverse, a.pair])).toEqual([
      ['a', 'b', false, 0],
      ['c', 'd', false, 1],
      ['b', 'a', true, 0],
      ['d', 'c', true, 1],
    ]);
    expect(new Set(list.map((a) => a.id)).size).toBe(4);
  });
  it('keeps the id when the answer changes, or the spaces, or the place', () => {
    const id = (front, back) => asks([{ front, back }])[0].id;
    expect(id('le chat', 'cat')).toBe(id(' le  chat', 'the cat'));
    expect(id('le chat', 'cat')).not.toBe(id('le chien', 'cat'));
  });
  it('tells apart two cards with one question, and drops a card written twice', () => {
    const list = asks([{ front: 'bank', back: 'money' }, { front: 'bank', back: 'river' }, { front: 'bank', back: 'money' }]);
    expect(list.map((a) => a.answer)).toEqual(['money', 'river']);
    expect(list[0].id).not.toBe(list[1].id);
  });
  it('makes short names without clashes', () => {
    const names = Array.from({ length: 20000 }, (_, i) => hash(`word ${i}`));
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((n) => /^[0-9a-z]{8}$/.test(n))).toBe(true);
  });
  it('knows Japanese and Korean by their scripts', () => {
    expect(scriptOf([{ front: '犬', back: 'いぬ' }])).toBe('ja');
    expect(scriptOf([{ front: '개', back: 'dog' }])).toBe('ko');
    expect(scriptOf([{ front: '狗', back: 'dog' }])).toBe(null);
  });
});

describe('writing cards', () => {
  const same = (card) => expect(parse(toText(card)).cards).toEqual([card]);
  it('writes what it reads', () => {
    same({ front: 'a', back: 'b', both: true });
    same({ front: '- a', back: 'b', both: false });
    same({ front: 'std::vector', back: 'a :: b', both: false });
    same({ front: 'Q: who?', back: 'me', both: false });
    for (const front of ['Q', 'q', 'A', '問', '答', '>', '-', '+', '- Q', 'Q -']) same({ front, back: 'x', both: true });
    same({ front: 'map :: (a -> b) -> [a]', back: 'applies', both: false });
    expect(pairs(parse(toText({ front: 'id :: a', back: 'x', both: true })).cards)).toEqual([['id :: a', 'x', false], ['x', 'id :: a', false]]);
    same({ front: 'two\nlines', back: 'and\nthree\nmore', both: false });
  });
  it('never closes the block early', () => {
    const code = { front: 'How?', back: 'Like this:\n```js\nfoo()\n```', both: false };
    for (const note of ['', '# T\n```flashcards\na :: b\n```\nend', '> - ~~~flashcards\n>   a :: b\n>   ~~~\n\nend', '- ```flashcards\n  a :: b\n  ```\nend', '```flashcards\na :: b']) {
      const next = addCards(note, [code]);
      expect(cardsIn(next).at(-1), next).toMatchObject(code);
      expect(next.endsWith('end')).toBe(note.endsWith('end'));
      const fixed = editCard(next, code, { ...code, front: 'How so?' });
      expect(cardsIn(fixed).at(-1), fixed).toMatchObject({ ...code, front: 'How so?' });
      expect(cardsIn(editCard(fixed, { ...code, front: 'How so?' }, null)).map((c) => c.front)).toEqual(note ? ['a'] : []);
    }
    expect(cardsIn(deckText({ cards: [code], odd: [] }))).toMatchObject([code]);
  });
  it('keeps lines that look like a question or an answer in their card', () => {
    const quiz = parse(toText({ front: 'The capital?\nA: Paris\nB: Rome', back: 'Paris\nQ: sure?' })).cards;
    expect(quiz).toEqual([{ front: 'The capital?<br>A: Paris\nB: Rome', back: 'Paris<br>Q: sure?', both: false }]);
    same({ front: 'Use {{name}} here', back: 'x', both: false });
  });
  it('leaves the lines of a block in a list where they are', () => {
    const add = (note, n = 3) => (n ? add(addCards(note, [{ front: `x${n}`, back: 'y' }]), n - 1) : note);
    expect(add('- a\n\n  ```flashcards\n  a :: b\n  ```\n')).toBe('- a\n\n  ```flashcards\n  a :: b\n  x3 :: y\n  x2 :: y\n  x1 :: y\n  ```\n');
    expect(add('> - ```flashcards\n>   a :: b\n>   ```', 1)).toBe('> - ```flashcards\n>   a :: b\n>   x1 :: y\n>   ```');
  });
  it('makes a block at the end of a note that has none', () => {
    expect(addCards('Words\n', [{ front: 'a', back: 'b' }])).toBe('Words\n\n```flashcards\na :: b\n```\n');
    expect(addCards('', [{ front: 'a', back: 'b' }])).toBe('```flashcards\na :: b\n```\n');
  });
  it('adds to the last block and leaves the rest alone', () => {
    const note = '```flashcards\na :: b\n```\nmid\n```flashcards\nc :: d\n\n```\nend';
    expect(addCards(note, [{ front: 'e', back: 'f', both: true }])).toBe('```flashcards\na :: b\n```\nmid\n```flashcards\nc :: d\ne ::: f\n```\nend');
  });
  it('keeps longer cards apart, and works in quotes and unclosed blocks', () => {
    const add = (note) => cardsIn(addCards(note, [{ front: 'x', back: 'y' }])).map((c) => c.front);
    expect(add('```flashcards\nQ: a\nA: b\nc\n```')).toEqual(['a', 'x']);
    expect(add('> ```flashcards\n> a :: b\n> ```\nend')).toEqual(['a', 'x']);
    expect(add('```flashcards\na :: b')).toEqual(['a', 'x']);
    expect(add('```flashcards\n```')).toEqual(['x']);
    expect(add('```flashcards\n- Q: a\n- A: b\n```')).toEqual(['a', 'x']);
    expect(add('```flashcards\n> :: a\n```')).toEqual(['>', 'x']);
  });
  it('closes what was left open', () => {
    const card = [{ front: 'x', back: 'y' }];
    expect(addCards('~~~flashcards\na :: b', card)).toBe('~~~flashcards\na :: b\nx :: y\n~~~');
    expect(addCards('# T\n```js\nfoo()', card)).toBe('# T\n```js\nfoo()\n```\n\n```flashcards\nx :: y\n```\n');
    expect(addCards('- ```js\n  foo()\n\nend', card)).toBe('- ```js\n  foo()\n\nend\n\n```flashcards\nx :: y\n```\n');
  });
  it('writes a new deck with the lines that are not cards yet', () => {
    const made = (text) => deckText(fromText(text));
    expect(made('a - b\n$$E=mc^2$$ $&')).toBe('```flashcards\na :: b\n$$E=mc^2$$ $&\n```\n');
    expect(made('Q: a\nA: b\nc\n\nstray')).toBe('```flashcards\nQ: a\nA: b\nc\n\nstray\n```\n');
    expect(made('```flashcards\na :: b\n```')).toBe('```flashcards\na :: b\n```\n');
    expect(made('one')).toBe('```flashcards\none\n```\n');
    expect(made('')).toBe('```flashcards\n```\n');
  });
});

describe('pairs in ordinary text', () => {
  it('takes the first two columns of a table, without its heading', () => {
    expect(pairs(findPairs('| Word | Meaning | More |\n| --- | :-: | --- |\n| **犬** | dog | x |\n| a \\| b | c | |\n|  | d | |\n\nafter'))).toEqual([
      ['犬', 'dog', false],
      ['a | b', 'c', false],
    ]);
  });
  it('takes list items, terms in bold and question lines, not tasks or ordinary text', () => {
    const note = ['- run - correr', '1. to eat = comer', '- [ ] buy - milk', '**Atom**: the smallest part', '**Cell:** a small room', '**Bold** words only', 'one - two', 'Q: why?', 'A: because', '', 'x ::: y', '- just a point'].join('\n');
    expect(pairs(findPairs(note))).toEqual([
      ['run', 'correr', false],
      ['to eat', 'comer', false],
      ['Atom', 'the smallest part', false],
      ['Cell', 'a small room', false],
      ['x', 'y', true],
      ['why?', 'because', false],
    ]);
  });
  it('leaves names with colons in ordinary text alone', () => {
    expect(pairs(findPairs('Use std::vector here.\nCall Foo::bar() first.\nPing fe80::1 now\n- std::vector - a list'))).toEqual([['std::vector', 'a list', false]]);
  });
  it('leaves code and existing cards alone', () => {
    expect(findPairs('```flashcards\na :: b\n```\n```\n- c - d\n```')).toEqual([]);
  });
  it('reads pasted columns and lists', () => {
    const { cards, odd } = fromText('perro\tdog\tnoun\ngato - cat\npez :: fish\nQ: x\nA: y\nwhat');
    expect(cards.map((c) => [c.front, c.back])).toEqual([['perro', 'dog'], ['gato', 'cat'], ['pez', 'fish'], ['x', 'y\nwhat']]);
    expect(odd).toEqual([]);
    expect(fromText('one\ntwo').odd).toEqual(['one', 'two']);
    const long = 'Use the formula\ny = mx + b\n**m**: the slope\na\tb';
    expect(fromText(`Q: Slope?\nA: ${long}\n\nx = y`).cards.map((c) => [c.front, c.back])).toEqual([['Slope?', long], ['x', 'y']]);
  });
});

describe('sentences with gaps', () => {
  const gap = (front) => ({ front, back: '', both: false, gaps: true });
  it('are cards, also as Anki writes them, and may have more to show with the answer', () => {
    expect(parse('{{Paris}} is in {{France|a country}}\n- The {{cat}} sat\nstd::vector is a {{container}}\n東京{{に}}行く。 ::: I go\n{{x}} :: a name\n`{{x}}` in Vue :: a value\n{{c1::Rome::city}} and {{c2::Oslo}}\n{{}} {{ }} no').cards).toEqual([
      gap('{{Paris}} is in {{France|a country}}'),
      gap('The {{cat}} sat'),
      gap('std::vector is a {{container}}'),
      { ...gap('東京{{に}}行く。'), back: 'I go' },
      { front: '{{x}}', back: 'a name', both: false },
      { front: '`{{x}}` in Vue', back: 'a value', both: false },
      gap('{{Rome|city}} and {{Oslo}}'),
    ]);
    expect(findPairs('Dear {{name}},\n- {{a}} b')).toEqual([]);
  });
  it('ask each gap, and are found again when the sentence changes', () => {
    const list = asks([gap('{{Paris}} is in {{France|a country}}'), gap('{{a}}, {{a}}')]);
    expect(list.map((a) => [a.question, a.answer, a.want])).toEqual([
      ['{{}} is in France', '{{Paris}} is in France', 'Paris'],
      ['Paris is in {{|a country}}', 'Paris is in {{France}}', 'France'],
      ['{{}}, a', '{{a}}, a', 'a'],
      ['a, {{}}', 'a, {{a}}', 'a'],
    ]);
    expect(asks([{ ...gap('a {{b}}'), back: 'c' }])).toMatchObject([{ id: asks([gap('a {{b}}')])[0].id, want: 'b', extra: 'c' }]);
    const [, hinted] = asks([gap('{{Paris}} is in {{France}}')]);
    expect(hinted.id).toBe(list[1].id);
    expect(asks([gap('In {{France}}')])[0].sum).toBe(list[1].sum);
  });
  it('are written as they are read', () => {
    for (const front of ['{{Paris}} is in {{France|a country}}', '- a {{b}}', 'std::vector is a {{container}}', '{{a}} : b', '私{{は}}']) for (const back of ['', 'x :: y', 'A: z']) expect(parse(toText({ ...gap(front), back })).cards).toEqual([{ ...gap(front), back }]);
    expect(parse(toText({ ...gap('a {{b}}'), back: 'x\ny' })).cards).toEqual([{ ...gap('a {{b}}'), back: 'x<br>y' }]);
    for (const front of ['a :: {{b}}', 'Q: {{a}}?', 'two\nlines {{a}}', 'x ::: y ::: {{b}}']) expect(parse(toText(gap(front))).cards, front).toMatchObject([{ gaps: true }]);
  });
});

describe('the topics of a deck', () => {
  it('are the headings above its blocks', () => {
    const block = (card) => `\`\`\`flashcards\n${card} :: x\n\`\`\``;
    const cards = cardsIn(['# Words', block('a'), '```sh\n# not a heading\n```', block('b'), '## **Food** and [drink](https://x.y) ##', 'text', block('c'), block('d')].join('\n'));
    expect(cards.map((c) => c.topic)).toEqual(['Words', 'Words', 'Food and drink', 'Food and drink']);
    expect(topicsOf(cards)).toEqual(['Words', 'Food and drink']);
    expect(topicsOf(cards.slice(0, 2))).toEqual([]);
    expect(topicsOf(cardsIn(`${block('a')}\n# One\n${block('b')}`))).toEqual([null, 'One']);
    const two = `# One\n${block('a')}\n# Two\n${block('b')}`;
    const add = (topic) => cardsIn(addCards(two, [{ front: 'x', back: 'y' }], topic)).map((c) => `${c.front} ${c.topic}`);
    expect([add('One'), add('Gone'), add()]).toEqual([['a One', 'x One', 'b Two'], ['a One', 'b Two', 'x Two'], ['a One', 'b Two', 'x Two']]);
  });
});

describe('ways round', () => {
  it('ask as written, both ways, or the back first', () => {
    const cards = [{ front: 'a', back: '1' }, { front: 'b', back: '2', both: true }, { front: '{{c}} d', back: '', gaps: true }];
    const of = (way) => asks(cards, way).map((a) => a.question);
    expect(of('written')).toEqual(['a', 'b', '{{}} d', '2']);
    expect(of('both')).toEqual(['a', 'b', '{{}} d', '1', '2']);
    expect(of('back')).toEqual(['{{}} d', '1', '2']);
    expect(asks(cards, 'back')[1].id).toBe(asks(cards, 'both')[3].id);
  });
});

describe('changing a card', () => {
  const card = (front, back, both = false) => ({ front, back, both });
  it('leaves the rest of the block as it is', () => {
    const code = '  - a :: b\n\nstray\nQ: one\ntwo\nA: x\nQ: three\nA: y\nc :: d\n\ne ::: f\na :: b';
    expect(editIn(code, card('a', 'b'), card('A', 'B', true))).toBe('  - A ::: B\n\nstray\nQ: one\ntwo\nA: x\nQ: three\nA: y\nc :: d\n\ne ::: f');
    expect(editIn(code, card('one\ntwo', 'x'), card('1', 'x'))).toBe(code.replace('Q: one\ntwo\nA: x', '1 :: x'));
    expect(editIn(code, card('three', 'y\nc :: d'), card('3', 'y'))).toBe(code.replace('Q: three\nA: y\nc :: d', '\n3 :: y'));
    expect(editIn(code, card('e', 'f', true), card('e\ng', 'f'))).toBe(code.replace('e ::: f', 'Q: e\ng\nA: f\n'));
    expect(editIn(code, card('e', 'f', true), null)).toBe(code.replace('e ::: f\n', ''));
    expect(editIn(code, card('nobody', 'x'), null)).toBe(code);
  });
  it('knows a card again once its words have readings', () => {
    const [before, after] = [asks([card('学校', 'がっこう · school')]), asks([card('学校[がっこう]', 'school'), card('一日[ついたち]', 'the 1st'), card('一日[いちにち]', 'one day'), card('何[なに]', 'what'), card('何[なん]', 'what')])];
    expect(after[0].id).toBe(before[0].id);
    expect(new Set(after.map((a) => a.id)).size).toBe(5);
  });
  it('works in every block, in quotes and lists', () => {
    const note = '# T\n```flashcards\na :: b\n```\n> ```flashcards\n> a :: b\n> c :: d\n> ```\n```js\na :: b\n```';
    expect(editCard(note, card('a', 'b'), card('x', 'y'))).toBe('# T\n```flashcards\n```\n> ```flashcards\n> x :: y\n> c :: d\n> ```\n```js\na :: b\n```');
    expect(editCard(note, card('c', 'd'), null)).toBe(note.replace('> c :: d\n', ''));
  });
  it('changes that card and no other, whatever is around it', () => {
    let seed = 7;
    const rand = (n) => (seed = (seed * 48271) % 2147483647) % n;
    const words = ['a', 'b c', 'Q', 'A: z', '- d', 'x\ny', 'p :: q', '{{g}} h', '```', 'Q: r'];
    const some = () => (rand(4) ? card(words[rand(7)], words[rand(10)], !rand(3)) : { front: `w${rand(9)} {{${rand(50)}}}`, back: ['', 'm', 'A: n :: o'][rand(3)], both: false, gaps: true });
    for (let i = 0; i < 4000; i++) {
      const code = Array.from({ length: 1 + rand(6) }, () => (rand(5) ? toText(some()) : ['', 'stray', '* n :: m'][rand(3)])).join('\n');
      const before = parse(code).cards;
      if (!before.length) continue;
      const was = before[rand(before.length)];
      const next = rand(4) ? some() : null;
      const wanted = next ? parse(toText(next)).cards : [];
      if (wanted.length > 1) continue; // (written as two)
      const same = (c) => JSON.stringify(c) === JSON.stringify(was);
      const first = before.findIndex(same);
      const expected = [...before.slice(0, first), ...wanted, ...before.slice(first + 1).filter((c) => !same(c))];
      expect(parse(editIn(code, was, next)).cards, JSON.stringify([code, was, next])).toEqual(expected);
    }
  });
});

describe('half a card', () => {
  it('is a line that isn’t a card yet, and can be gone on with', () => {
    const line = halfText({ front: 'bonjour\nsalut ', back: '' });
    expect(line).toBe('bonjour<br>salut ::');
    expect(startOf(line)).toEqual({ front: 'bonjour<br>salut', back: '' });
    // As it was typed, whatever it looks like.
    for (const half of [['', 'hello'], ['A: or an?', ''], ['Q: tip', ''], ['- 5', ''], ['std::vector', ''], ['a :: b', ''], ['', 'A: x'], ['', 'std::vector'], ['', '{{x}} in y']]) {
      const [front, back] = half;
      expect(parse(halfText({ front, back })).cards).toEqual([]);
      expect(startOf(halfText({ front, back }))).toEqual({ front, back });
    }
    expect([startOf('- bonjour'), startOf('Q: What?'), startOf('A: That'), startOf('a ：： ')]).toEqual([
      { front: 'bonjour', back: '' },
      { front: 'What?', back: '' },
      { front: '', back: 'That' },
      { front: 'a', back: '' },
    ]);
  });
  it('goes at the end of the block, never into a card', () => {
    expect(addHalf('a :: b\n', 'c ::')).toBe('a :: b\nc ::');
    expect(addHalf('', 'c ::')).toBe('c ::');
    const long = addHalf('Q: a\nA: b', 'c ::');
    expect(parse(long)).toEqual({ cards: [{ front: 'a', back: 'b', both: false }], odd: ['c ::'] });
    expect(addHalf('a :: b\nc ::\nd :: e', 'cc ::', 'c ::')).toBe('a :: b\nd :: e\ncc ::');
    expect(addHalf('a :: b', 'std::vector ::')).toBe(null); // reads as a card
    // What stood under an unanswered question doesn't become part of the answer above.
    const code = 'Q: one\nA: 1\nQ: two\nmore';
    expect(parse(addHalf(code, 'twoo ::', 'Q: two'))).toEqual({ cards: [{ front: 'one', back: '1', both: false }], odd: ['more', 'twoo ::'] });
    expect(finish(code, 'Q: two', null)).toBe('Q: one\nA: 1\n\nmore');
  });
  it('becomes one where it is', () => {
    const card = { front: 'c', back: 'd', both: false };
    expect(finish('a :: b\n- c ::\ne :: f', '- c ::', card)).toBe('a :: b\n- c :: d\ne :: f');
    expect(finish('a :: b\nc ::\ne :: f', 'c ::', { ...card, back: 'd\nd' })).toBe('a :: b\nQ: c\nA: d\nd\n\ne :: f');
    expect(finish('Q: c\nmore', 'Q: c', card)).toBe('c :: d\nmore');
    expect(finish('a :: b\nc ::', 'c ::', null)).toBe('a :: b');
  });
  it('that is a question keeps the colons in it', () => {
    expect(startOf('Q: foo :: bar')).toEqual({ front: 'foo :: bar', back: '' });
  });
  it('comes last when someone took its line out', () => {
    expect(finish('a :: b', 'c ::', { front: 'c', back: 'd', both: false })).toBe('a :: b\nc :: d');
    expect(finish('a :: b', 'c ::', null)).toBe('a :: b');
  });
});

// (Every example works on its own, so each has its copy.)
it('saves changes as the Kanban example does', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  expect(read('./changes.js')).toBe(read('../kanban/changes.js'));
});
