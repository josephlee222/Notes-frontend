import { localized, t } from '../i18n';

// What the server wants to be sure about before it installs a zip, by the code in its answer (409): a title, what
// would happen, and the button. `m` is { name, version, installed } of what is in the zip; `on` the name of the module
// whose Update button was used.
const QUESTIONS = {
  __proto__: null,
  other_module: (m, on) => [t('Install {name} {version}?', m), t('This package contains a different module. {name} is not changed.', { name: on }), t('Install')],
  older: (m) => [t('Downgrade {name} to {version}?', m), t('The installed version {installed} is newer.', m), t('Downgrade')],
  same_version: (m) => [
    t('Replace {name} {version}?', m),
    t('This version is already installed and will be replaced. All settings and data are kept.'),
    t('Replace'),
  ],
};

/** Whether the server only asks to be sure, so that the same file can be sent again with a yes. */
export const isQuestion = (e) => e.status === 409 && !!QUESTIONS[e.code];
/** [title, text, button] for asking: { code, name, version, installed, on }. */
export const questionWords = (asking) => QUESTIONS[asking.code](asking, asking.on);

/** Whether a package takes the place of a module that people know by another name: { name, installed } of what is in it. */
export const renamed = ({ name, installed: was }) => !!was && localized(was, 'name') !== name;
