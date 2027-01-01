// A new module as it came: what it is, and what is in it.
import { Box, Typography } from '@mui/material';
import { t, tn } from 'notes-kit/react';
import { placeOf } from '../model/catalogue.js';
import { Tag, Tile } from '../ui/controls.jsx';
import { languageName } from '../words/languages.js';

/** How much of what it does is blocks. */
function doesText({ things, asCode }) {
  if (!things) return null;
  return asCode === things ? t('Code') : asCode ? t('Blocks, {n} with code', { n: asCode }) : t('Blocks');
}

/** answer: what answerOf() of answer.js gives. */
export function Came({ answer }) {
  const { project } = answer;
  const [screens, data] = [project.screens, project.data].map((all) => Object.keys(all).length);
  const tags = [...Object.keys(project.places).map((id) => t(placeOf(id).name)), screens > 1 && tn(screens, '{n} screen', '{n} screens'), data > 0 && tn(data, '{n} kind of data', '{n} kinds of data'), doesText(answer)].filter(Boolean);
  return (
    <Box sx={{ mt: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Tile color={project.color} icon={project.icon?.d} size={44} />
        <Box sx={{ minWidth: 0 }} lang={project.language}>
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.35, overflowWrap: 'anywhere' }}>{project.name}</Typography>
          {project.summary && <Typography variant="body2" color="textSecondary" sx={{ overflowWrap: 'anywhere' }}>{project.summary}</Typography>}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}>
        {tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}
        {project.languages.map((language) => <Tag key={language} lang={language}>{languageName(language)}</Tag>)}
      </Box>
    </Box>
  );
}
