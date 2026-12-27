import { describe, expect, it } from 'vitest';
import { isFunction, read, work } from './formula.js';
import { guide, replaceTable, SAMPLE, tableNow, tablesIn, toBlock, toPlain } from './mdtables.js';
import { writeNumber } from './numbers.js';
import { compute, parse } from './sheet.js';

const PRICES = '| Item | Price | Qty |\n| --- | ---: | --- |\n| Rice | $4.50 | 2 |\n| Eggs | $3.20 | 3 |';
const only = (content) => {
  const tables = tablesIn(content);
  expect(tables).toHaveLength(1);
  return tables[0];
};
const code = (block) => block.split('\n').slice(1, -1).join('\n');
/** The cells sheet.js reads in a block. */
const cells = (block) => {
  const { head, rows, foot } = parse(code(block));
  return [head.cells.map((c) => c.text), ...[...rows, ...foot].map((row) => row.cells)];
};
const table = (head, ...rows) => {
  const line = (row) => `| ${row.join(' | ')} |`;
  return only([line(head), line(head.map(() => '-')), ...rows.map(line)].join('\n'));
};

describe('finding tables', () => {
  it('reads the cells of a Markdown table and says where it is', () => {
    const content = `# Trip\n\ntext\n\n${PRICES}\n\nmore`;
    const found = only(content);
    expect(found).toMatchObject({ kind: 'markdown', title: 'Trip', text: PRICES, cells: [['Item', 'Price', 'Qty'], ['Rice', '$4.50', '2'], ['Eggs', '$3.20', '3']] });
    expect(content.slice(found.start, found.end)).toBe(PRICES);
  });

  it.each([
    ['without bars at the ends', 'a | b\n--- | ---\n1 | 2', [['a', 'b'], ['1', '2']]],
    ['with one column', '| a |\n|---|\n| 1 |', [['a'], ['1']]],
    ['right under a text', 'text\n| a | b |\n|:-:|--|', [['a', 'b']]],
    ['up to another block', '| a | b |\n|-|-|\n| 1 | 2 |\n- item', [['a', 'b'], ['1', '2']]],
    ['with a text right under it, which is a row', '| a | b |\n|-|-|\n1', [['a', 'b'], ['1']]],
    ['with bars in its cells', '| a \\| b | `c\\|d` |\n|-|-|\n| \\\\| x |', [['a | b', '`c|d`'], ['\\', 'x']]],
    ['with rows of any length', '| a | b |\n|-|-|\n| 1 |\n| 1 | 2 | 3 |', [['a', 'b'], ['1'], ['1', '2', '3']]],
    ['with backslashes only Markdown needs', '| a\\_b |\n|-|\n| \\$4.50 |\n| \\*a\\* |', [['a_b'], ['$4.50'], ['\\*a\\*']]],
    ['a little indented', '   | a |\n   |-|', [['a']]],
  ])('finds one %s', (_, content, rows) => expect(only(content).cells).toEqual(rows));

  it.each([
    ['in code', '```\n| a |\n|-|\n```'],
    ['in code with longer fences', '~~~~ md\n~~~\n| a |\n|-|\n~~~~'],
    ['in code that never ends', '  ```js\n| a |\n|-|\n\n| a |\n|-|'],
    ['in indented code', 'text\n\n    | a |\n    |-|'],
    ['in a comment', '<!-- old\n\n| a |\n|-|\n-->'],
    ['in HTML', '<div>\n| a |\n|-|\n</div>'],
    ['in a formula', '$$\n| a |\n|-|\n$$'],
    ['in a list', '- item\n\n  | a |\n  |-|\n\n1. | b |\n   |-|'],
    ['in a quote', '> | a |\n> |-|'],
    ['right under the text of a list or a quote', '- item\n| a |\n|-|\n\n> quote\n| a |\n|-|'],
    ['with another number of cells', '| a | b |\n|-|'],
    ['with a heading for a line', 'a\n---\n| b |\n\n---'],
  ])('leaves alone what looks like one %s', (_, content) => expect(tablesIn(content)).toEqual([]));

  it('finds the blocks of this module', () => {
    const content = 'x\n```table\na | b\n1 | 2\n```\n## Months #\n~~~~ Chart of it\nm | n\n~~~~\n```js\ntable\n```\n   ```table\n   a\n     b';
    expect(tablesIn(content)).toMatchObject([
      { kind: 'table', code: 'a | b\n1 | 2', title: '', text: '```table\na | b\n1 | 2\n```' },
      { kind: 'chart', code: 'm | n', title: 'Months' },
      { kind: 'table', code: 'a\n  b' },
    ]);
  });

  it('shows a heading without the backslashes only Markdown needs', () => {
    expect(only('## Under \\$500 \\#1\n\n| a |\n|-|').title).toBe('Under $500 #1');
  });
  it('takes the nearest heading above', () => {
    const one = '\n\n| a |\n|-|\n\n';
    expect(tablesIn(`${one}# A # \n${one}Big\ntitle\n---${one}#\n${one}#hash\n> # quoted\n${one}`).map((x) => x.title)).toEqual(['', 'A', 'Big title', '', '']);
    expect(only(`---\ntitle: Trip\n---${one}`).title).toBe('');
  });

  it('keeps to the lines of Windows', () => {
    const content = `a\r\n\r\n${PRICES.replace(/\n/g, '\r\n')}\r\n\r\nb`;
    const found = only(content);
    expect(found.text).toBe(PRICES);
    expect(content.slice(found.start, found.end)).toBe(PRICES.replace(/\n/g, '\r\n'));
    expect(only('```table\r\na\r\nb\r\n```\r\n').code).toBe('a\nb');
  });

  it('is quick on long and hostile notes', () => {
    const size = 1_000_000;
    const long = [
      `${PRICES}\n\ntext\n\n`.repeat(size / 90),
      '| a |\n|-|\n'.repeat(size / 10),
      '|'.repeat(size),
      `a\n${'|-'.repeat(size / 2)}`,
      '> '.repeat(size / 2),
      '- '.repeat(size / 2),
      `${'- '.repeat(1000)}x\n`.repeat(size / 2000),
      '#'.repeat(size),
      `# ${'# '.repeat(size / 2)}x`,
      '`'.repeat(size),
      `<a${' b'.repeat(size / 2)}`,
      `<a b="${' '.repeat(size)}`,
      `<${'a '.repeat(size / 2)}`,
      '* '.repeat(size / 2) + 'x',
      `${' '.repeat(size)}x`,
      '\\'.repeat(size),
      '\t'.repeat(size / 10),
      '\n'.repeat(size),
      `[^${'a'.repeat(size)}`,
      `a\n${'-'.repeat(size)}x`,
    ];
    for (const content of long) {
      const at = performance.now();
      tablesIn(content);
      expect(performance.now() - at, content.slice(0, 20)).toBeLessThan(2500);
    }
  });
});

describe('a Markdown table as a block', () => {
  it('has the same cells', () => {
    const block = toBlock(only(PRICES));
    expect(block).toBe('```table\nItem | Price | Qty\nRice | $4.50 | 2\nEggs | $3.20 | 3\n```');
    expect(only(block)).toMatchObject({ kind: 'table', code: code(block) });
  });

  it.each([
    ['bars', ['a | b', 'c'], ['|', 'x | y | z']],
    ['empty cells first and last', ['', 'b', ''], ['', '1', '2'], ['', '', '']],
    ['empty cells first under an empty name', ['', 'b', 'c'], ['x', '1', '2'], ['', '1', '2'], ['', '', '3']],
    ['settings', ['chart: a', 'b'], ['x: 5', '1'], ['sort: a', ''], ['show：', '']],
    ['commas and tabs in the only column', ['a, b; c'], ['1\t2'], ['1, 2']],
    ['one empty name', [''], ['a']],
    ['a backslash at the end', ['a', 'b\\'], ['\\', '\\\\'], ['x\\', '']],
    ['marks', ['**a**', '`b`'], ['[x](y)', '1<br>2']],
    ['dashes', ['a', 'b'], ['-', '-'], ['--', ''], ['1', '---']],
  ])('keeps %s', (_, ...rows) => {
    const made = cells(toBlock({ kind: 'markdown', cells: rows }));
    const width = rows[0].length;
    expect(made.map((row) => [...row, ...Array(width).fill('')].slice(0, width))).toEqual(rows.map((row) => row.map((c) => c.replace('\t', ' '))));
  });

  it('keeps cells beyond the last name, and drops lines of nothing but dashes', () => {
    expect(cells(toBlock(only('| a |\n|-|\n| 1 | 2 |\n| --- | --- |\n| 3 |')))).toEqual([['a'], ['1', '2'], ['3']]);
  });

  it('keeps a formula in a name only when it is one', () => {
    const head = (...names) => parse(code(toBlock(table(names)))).head.cells;
    expect(head('Price', 'Qty', 'Total = Price * Qty')[2]).toMatchObject({ name: 'Total', formula: 'Price * Qty' });
    expect(head('Speed (v = d/t)', 'A = B')).toMatchObject([{ name: 'Speed (v = d/t)', formula: '' }, { name: 'A = B', formula: '' }]);
  });

  it('keeps the side its columns are on', () => {
    const text = '| Name | Mid | Price |\n| :--- | :---: | ---: |\n| a | b | c |';
    expect(code(toBlock(only(text)))).toBe('Name | Mid | Price\n:--- | :---: | ---:\na | b | c');
    expect(toPlain(only(toBlock(only(text))))).toBe(text);
  });
  it('gets a chart', () => {
    const block = toBlock(only(PRICES), { chart: true });
    expect(block).toBe('```table\nItem | Price | Qty\nRice | $4.50 | 2\nEggs | $3.20 | 3\n\nchart: columns\n```');
  });

  it('is in a fence longer than any in its cells', () => {
    const block = toBlock(table(['a', 'b'], ['````', '`x`']));
    expect(block.split('\n')[0]).toBe('`````table');
    expect(only(`${block}\n\ntext`).text).toBe(block);
  });

  describe('with totals in the last row', () => {
    const last = (...row) => code(toBlock(table(['Item', 'Price', 'Qty'], ['Rice', '$4.50', '2'], ['Eggs', '$3.20', '3'], row))).split('\n').slice(3);

    it.each(['Total', '**Total**', 'TOTAL:', 'Sum', 'Grand total', '合計', '合计', '總計', '总计'])('goes on adding up %s', (label) => {
      expect(last(label, '$7.70', '**5**')).toEqual(['---', `${label} | =sum | =sum`]);
    });
    it('leaves the numbers that are something else', () => {
      expect(last('Total', '$7.70', '6')).toEqual(['---', 'Total | =sum | 6']);
      expect(last('Total', '$8', '')).toEqual(['---', 'Total | $8']);
      expect(last('Total', '7.70', '')).toEqual(['---', 'Total | 7.70']); // (dollars, and not said so)
    });
    it('takes other rows for what they are', () => {
      expect(last('Total war', '$7.70', '5')).toEqual(['Total war | $7.70 | 5']);
      expect(last('Total', 'much', '')).toEqual(['Total | much']);
      expect(code(toBlock(table(['a', 'b'], ['Total', '5']))).split('\n')).toEqual(['a | b', 'Total | 5']);
    });
    it('shows the same numbers', () => {
      const was = table(['Item', 'Price'], ['a', '0.1'], ['b', '0.2'], ['', 'free'], ['Total', '0.3']);
      expect(toPlain(only(toBlock(was))).split('\n').at(-1)).toBe('| Total | 0.3 |');
    });
  });
});

describe('a block as a Markdown table', () => {
  const plain = (text, words) => toPlain(only(`\`\`\`table\n${text}\n\`\`\``), words);

  it('has the results filled in', () => {
    expect(plain('Item | Price | Qty | Total = Price * Qty\nRice | $4.50 | 2\nEggs | $3.20 | 3\n---\nTotal | | | =sum\n\nchart: columns')).toBe(
      '| Item | Price | Qty | Total |\n| --- | ---: | ---: | ---: |\n| Rice | $4.50 | 2 | $9.00 |\n| Eggs | $3.20 | 3 | $9.60 |\n| Total |  |  | $18.60 |',
    );
  });
  it('has the rows in the order they show, and the words of the reader', () => {
    expect(plain('a | b = a > 2\n1\n3\nsort: a, down', { yes: 'はい', no: 'いいえ' })).toBe('| a | b |\n| ---: | --- |\n| 3 | はい |\n| 1 | いいえ |');
  });
  it('comes back as the table it was', () => {
    const was = only(PRICES);
    const back = toPlain(only(toBlock(was)));
    expect(only(back).cells).toEqual(was.cells);
  });
  it('keeps words with signs in them', () => {
    const text = '| a | b |\n| --- | --- |\n| \\<name> | \\_\\_init\\_\\_.py |\n| 10\\*20\\*30 cm | \\&lt;b> |\n| *it* | \\$x\\$ |';
    expect(toPlain(only(toBlock(only(text))))).toBe(text);
  });
  it('keeps bars and backslashes in cells', () => {
    const rows = [['a|b', '\\|'], ['\\\\|x', 'y\\'], ['|', '1']];
    expect(only(toPlain(only(toBlock({ kind: 'markdown', cells: rows })))).cells).toEqual(rows);
  });
  it('is nothing without a text', () => expect(plain('\n')).toBe(null));
});

describe('changing the note', () => {
  const block = (content, at = 0) => {
    const found = tablesIn(content)[at];
    return replaceTable(content, found, toBlock(found));
  };
  it('puts a block in the place of a table', () => {
    expect(block('# A\n| a |\n|-|\n| 1 |\n# B\n')).toBe('# A\n```table\na\n1\n```\n# B\n');
    expect(block('| a |\r\n|-|\r\n\r\nx\r\n')).toBe('```table\r\na\r\n```\r\n\r\nx\r\n');
  });
  it('sets a table apart from the text around it', () => {
    const back = (content) => replaceTable(content, only(content), '| a |\n| - |');
    expect(back('text\n```table\na\n```\nmore')).toBe('text\n\n| a |\n| - |\n\nmore');
    expect(back('text\r\n\r\n```table\r\na\r\n```\r\n  \r\nmore')).toBe('text\r\n\r\n| a |\r\n| - |\r\n  \r\nmore');
    expect(back('```table\na\n```')).toBe('| a |\n| - |');
    expect(back('\n```table\na\n```\n')).toBe('\n| a |\n| - |\n');
  });

  const one = '| a |\n|-|\n| 1 |';
  it('finds the table again when the text around it changed', () => {
    const was = only(`x\n\n${one}`);
    expect(replaceTable(`much more text\n\n${one}\n\ny`, was, 'T')).toBe('much more text\n\nT\n\ny');
    expect(replaceTable(`\`\`\`\n${one}\n\`\`\``, was, 'T')).toBe(null);
    expect(replaceTable(`${one}\n| 2 |`, was, 'T')).toBe(null);
  });
  it('tells tables with the same text apart by their heading, then by their place', () => {
    const [, second] = tablesIn(`# A\n${one}\n\n# B\n${one}`);
    expect(tableNow(`# New\n${one}\n\n# A\n${one}\n\n# B\n${one}`, second).title).toBe('B');
    const [, , third] = tablesIn(`${one}\n\n${one}\n\n${one}`);
    expect(tableNow(`${one}\n\nx\n\n${one}\n\n${one}`, third).start).toBe(third.start + 3);
  });
  it('knows a table that someone typed in since', () => {
    const was = only(one);
    expect(tableNow(`${one}\n| 2 |`, was).cells).toEqual([['a'], ['1'], ['2']]);
    expect(tableNow(one.replace('a', 'b'), was)).toBe(null);
    expect(tableNow(`${one}\n| 2 |\n\n${one}\n| 3 |`, was)).toBe(null); // (which of the two?)
    expect(tableNow('```table\na\n1\n2\n```', only('```table\na\n1\n```')).code).toBe('a\n1\n2');
  });
});

describe('the cheat sheet', () => {
  const parts = guide();
  const all = parts.flatMap((part) => part.examples);
  const cell = (formula, text = SAMPLE) => {
    const [names, first, ...rest] = text.split('\n');
    return compute(parse([names, `${first} | ${formula}`, ...rest].join('\n'))).rows[0].at(-1);
  };
  // The ones about another table than the sample.
  const OTHERS = {
    '=sum(Jan, Feb, Mar)': ['Name | Jan | Feb | Mar\nRent | 1 | 2 | 3\nFood | 10 | 20 | 30', '6'],
    '=[Price/kg] * 2': ['Item | Price/kg\nRice | 3.5', '7'],
    '=Due - today()': ['Task | Due\nRent | 2126-12-31', /^\d+,\d+$/],
  };

  it('has only examples that work, with their results', () => {
    const formulas = all.filter(({ code: text }) => text.startsWith('=') && text !== '=sum');
    expect(formulas.length).toBeGreaterThan(30);
    for (const { code: text, result } of formulas) {
      const [own, comes] = OTHERS[text] || [];
      const { error, text: shows } = cell(text, own);
      expect(error, text).toBe(undefined);
      if (own) expect(shows).toMatch(comes);
      else expect(result && shows, text).toBe(result);
    }
    const { rows, foot } = compute(parse(`Item | Price | Qty | Total = Price * Qty\n${SAMPLE.split('\n').slice(1).map((row) => row.replace(/ \| [^|]*$/, '')).join('\n')}\n---\nTotal | =sum`));
    expect(rows.map((row) => row[3].text)).toEqual(['$9.00', '$9.60', '$5.50']);
    expect(foot[0][1].text).toBe(all.find(({ code: text }) => text === '=sum').result);
  });
  it('has every function', () => {
    const used = new Set(all.flatMap(({ code: text }) => text.match(/[a-z]+(?=\()/g) || []));
    const known = 'sum average min max count median round floor ceil roundup rounddown abs sqrt mod percent if and or not countif sumif averageif product stdev today';
    for (const name of known.split(' ')) expect(used.has(name) && isFunction(name), name).toBe(name);
    for (const { hint, examples } of parts) for (const name of hint?.split(', ') || []) expect(examples.some(({ code: text }) => text.includes(`${name}(`)), name).toBe(true);
  });
  it('has lines of sums with the results of a ```calc block', () => {
    const names = [];
    const above = [];
    for (const { code: line, result } of parts.at(-1).examples) {
      const [, name, sum] = /^(?:(\w+) = )?(.+)$/.exec(line);
      const value = work(read(sum, { names, cells: false, units: true }), { name: (n) => n.value, above: () => above });
      expect(writeNumber(value), line).toBe(result);
      if (name) names.push({ key: name.toLowerCase(), value });
      above.push(value);
    }
  });
});
