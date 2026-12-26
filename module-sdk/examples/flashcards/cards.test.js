import { describe, expect, it } from 'vitest';
import { addCards, asks, cardsIn, deckText, findPairs, fromText, hash, parse, scriptOf, toText } from './cards.js';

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
    expect(toText({ front: '```', back: 'x\n```\ny' })).not.toMatch(/^\s*```/m);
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
