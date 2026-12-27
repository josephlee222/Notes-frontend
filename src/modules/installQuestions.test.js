// A question and its button say the same verb in every language. ("Replace" alone is about a webhook's secret, which
// Japanese issues anew.)
import { afterEach, expect, it, vi } from 'vitest';
import { languageFiles } from '../../scripts/i18n.mjs';

afterEach(() => vi.unstubAllGlobals());

it.each(languageFiles())('the buttons of the questions before an install fit them in %s', async (id) => {
  vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: (k) => (k === 'notes.lang' ? id : null) });
  vi.stubGlobal('document', { documentElement: {} });
  await (await import('../i18n')).startLanguage();
  const { questionWords } = await import('./installQuestions');
  for (const code of ['other_module', 'older', 'same_version']) {
    const [title, , button] = questionWords({ code, name: 'Kanban', version: '2.0.0', installed: '2.0.2', on: 'Decks' });
    const verb = button.slice(0, code === 'older' ? 1 : 2);
    expect(title).toContain(verb);
  }
});
