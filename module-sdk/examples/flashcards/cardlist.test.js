import { expect, test } from 'vitest';
import { groups } from './cardlist.js';
import { asks, cardsIn, topicsOf } from './cards.js';

const deck = (content) => {
  const cards = cardsIn(content);
  return { cards, asks: asks(cards), topics: topicsOf(cards) };
};

test('cards are grouped by topic, a both-ways card once', () => {
  const g = groups(deck('# Animals\n```flashcards\n犬 ::: dog\n猫 :: cat\n```\n# Drinks\n```flashcards\n水 :: water\n```'));
  expect(g.cards.map(([place, mine]) => [place, mine.length])).toEqual([[0, 2], [1, 1], [2, 1]]);
  expect([...g.topics].map(([name, mine]) => [name, mine.length])).toEqual([['Animals', 3], ['Drinks', 1]]);
});

test('a search finds a word with a reading by either, and kana of both kinds', () => {
  const { words } = groups(deck('```flashcards\n食[た]べる :: to **eat**\nコーヒー[こーひー] :: Coffee\n[あ] :: b\n```'));
  for (const word of ['食べる', 'たべる', 'to eat']) expect(words.get(0)).toContain(word);
  expect(words.get(1)).toContain('こーひー');
  expect(words.get(1)).toContain('coffee');
  expect(words.size).toBe(3);
});
