import { useState } from 'react';
import { Button, FormControlLabel, ListItemText, Menu, MenuItem, Radio, RadioGroup } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import TranslateRounded from '@mui/icons-material/TranslateRounded';
import { chooseLanguage, language, languageName, languagePref, LANGUAGES, systemLanguageName, t } from '../i18n';
import { layoutTransition } from '../motion';

// Each language is written in itself, tagged so its characters are drawn (and read aloud) as its own.
const Own = ({ of }) => <span lang={of.id}>{of.name}</span>;

/** Switches the app over with a short fade. Throws when the language's texts can't be fetched (offline, first use). */
async function switchTo(pref) {
  const apply = await chooseLanguage(pref);
  if (apply) layoutTransition('language', apply);
}

/** Settings › Language: the browser's language, or one of the app's. */
export function LanguageChoice({ onDone, onError }) {
  const [value, setValue] = useState(languagePref);
  const pick = async (pref) => {
    const before = value;
    setValue(pref);
    try {
      await switchTo(pref);
      onDone();
    } catch {
      setValue(before);
      onError(t("Couldn't load that language. Connect to the internet and try again."));
    }
  };
  return (
    <RadioGroup value={value} onChange={(e) => pick(e.target.value)} sx={{ px: 1 }}>
      <FormControlLabel value="system" control={<Radio />} label={t('System default ({language})', { language: systemLanguageName() })} sx={{ minHeight: 48 }} />
      {LANGUAGES.map((l) => (
        <FormControlLabel key={l.id} value={l.id} control={<Radio />} label={<Own of={l} />} sx={{ minHeight: 48 }} />
      ))}
    </RadioGroup>
  );
}

/** The sign-in page's language button, for when the browser's language isn't the one you want. */
export function LanguageButton({ onError }) {
  const [anchor, setAnchor] = useState(null);
  const pick = (id) => {
    setAnchor(null);
    if (id !== language()) switchTo(id).catch(() => onError(t("Couldn't load that language. Connect to the internet and try again.")));
  };
  return (
    <>
      <Button
        color="inherit"
        size="small"
        startIcon={<TranslateRounded />}
        endIcon={<ExpandMoreRounded />}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        aria-label={t('Language: {language}', { language: languageName() })}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ color: 'text.secondary' }}
      >
        {languageName()}
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {LANGUAGES.map((l) => (
          <MenuItem key={l.id} selected={l.id === language()} onClick={() => pick(l.id)} sx={{ minHeight: 48 }}>
            <ListItemText><Own of={l} /></ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
