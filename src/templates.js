const today = () => new Date().toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

export const BUILT_IN_TEMPLATES = [
  {
    id: 'builtin-meeting',
    title: 'Meeting notes',
    get content() {
      return `**Date:** ${today()}\n**Attendees:** \n\n## Agenda\n- Topic\n\n## Notes\n\n\n## Decisions\n- Decision\n\n## Action items\n- [ ] Task\n`;
    },
    tags: ['meeting'],
    color: 'blue',
  },
  {
    id: 'builtin-journal',
    get title() {
      return `Journal · ${new Date().toLocaleDateString([], { dateStyle: 'medium' })}`;
    },
    get content() {
      return `## ${today()}\n\n**Grateful for**\n- \n\n**Today I**\n\n\n**Tomorrow I want to**\n- [ ] Something\n`;
    },
    tags: ['journal'],
    color: 'purple',
  },
  {
    id: 'builtin-todo',
    title: 'To-do list',
    content: '- [ ] First task\n- [ ] Second task\n- [ ] Third task\n',
    tags: [],
    color: 'amber',
  },
  {
    id: 'builtin-shopping',
    title: 'Shopping list',
    content: '## Groceries\n- [ ] Milk\n\n## Household\n- [ ] Soap\n',
    tags: ['shopping'],
    color: 'green',
  },
];
