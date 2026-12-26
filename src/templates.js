import { dateOnly, formatDate } from './format';
import { t } from './i18n';

const today = () => formatDate(new Date(), { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const lines = (...all) => all.map((l) => `${l}\n`).join('');

// Getters, so the text is in the app's language and has today's date when a template is used.
export const BUILT_IN_TEMPLATES = [
  {
    id: 'builtin-meeting',
    get title() {
      return t('Meeting notes');
    },
    get content() {
      return lines(
        `**${t('Date:')}** ${today()}`,
        `**${t('Attendees:')}** `,
        '',
        `## ${t('Agenda')}`,
        `- ${t('Topic')}`,
        '',
        `## ${t('Notes', { ctx: 'meeting' })}`,
        '',
        '',
        `## ${t('Decisions')}`,
        `- ${t('Decision')}`,
        '',
        `## ${t('Action items')}`,
        `- [ ] ${t('Task')}`,
      );
    },
    get tags() {
      return [t('meeting')];
    },
    color: 'blue',
  },
  {
    id: 'builtin-journal',
    get title() {
      return t('Journal · {date}', { date: dateOnly(new Date()) });
    },
    get content() {
      return lines(
        `## ${today()}`,
        '',
        `**${t('Grateful for')}**`,
        '- ',
        '',
        `**${t('Today I')}**`,
        '',
        '',
        `**${t('Tomorrow I want to')}**`,
        `- [ ] ${t('Something')}`,
      );
    },
    get tags() {
      return [t('journal')];
    },
    color: 'purple',
  },
  {
    id: 'builtin-todo',
    get title() {
      return t('To-do list');
    },
    get content() {
      return lines(`- [ ] ${t('First task')}`, `- [ ] ${t('Second task')}`, `- [ ] ${t('Third task')}`);
    },
    tags: [],
    color: 'amber',
  },
  {
    id: 'builtin-shopping',
    get title() {
      return t('Shopping list');
    },
    get content() {
      return lines(`## ${t('Groceries')}`, `- [ ] ${t('Milk')}`, '', `## ${t('Household')}`, `- [ ] ${t('Soap')}`);
    },
    get tags() {
      return [t('shopping')];
    },
    color: 'green',
  },
];
