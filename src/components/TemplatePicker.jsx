import { Box, Button, Card, CardActionArea, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { BUILT_IN_TEMPLATES } from '../templates';
import { noteColor } from '../notes';
import { NOTE_FONT } from '../noteText';
import { useModule } from '../modules/useModules';
import { t } from '../i18n';
import FullScreenDialog from './FullScreenDialog';
import Markdown from './Markdown';
import { usePhone } from './usePhone';

export function TemplateCard({ template, onClick }) {
  const theme = useTheme();
  const tint = noteColor(template.color, theme.palette.mode);
  return (
    <Card sx={{ breakInside: 'avoid', mb: 1.5, ...(tint ? { bgcolor: tint, borderColor: 'transparent' } : {}) }}>
      <CardActionArea onClick={onClick} sx={{ p: 1.75, display: 'block' }}>
        <Typography variant="subtitle2" sx={{ fontFamily: NOTE_FONT, fontWeight: 600, mb: 0.5, overflowWrap: 'break-word' }}>
          {template.title || t('Untitled template')}
        </Typography>
        <Box
          aria-hidden
          sx={{
            maxHeight: '8.25rem',
            overflow: 'hidden',
            // (a tick box stands a little to the left of the text, and would be cut off)
            ml: -0.5,
            pl: 0.5,
            pointerEvents: 'none',
            fontSize: '0.8125rem',
            color: 'text.secondary',
            maskImage: 'linear-gradient(#000 70%, transparent)',
            '& h1, & h2, & h3': { fontSize: 14, my: 0.5 },
            '& p, & ul, & ol': { my: 0.25 },
            '& *': { fontSize: 'inherit !important' },
          }}
        >
          <Markdown imageWidth={320} linkImages={false}>{template.content || ''}</Markdown>
        </Box>
      </CardActionArea>
    </Card>
  );
}

export default function TemplatePicker({ open, onClose, onPick }) {
  const market = useModule('marketplace');
  const mine = (useNotes({ templates: true }) || []).filter((tpl) => tpl.title || tpl.content);
  const nav = useNavigate();
  const phone = usePhone();
  const pick = (tpl) => onPick({ title: tpl.title, content: tpl.content, tags: tpl.tags, color: tpl.color });
  const section = (label, list) =>
    list.length > 0 && (
      <>
        <Typography variant="overline" color="textSecondary" sx={{ display: 'block', px: 0.5 }}>
          {label}
        </Typography>
        <Box sx={{ columnCount: 2, columnWidth: '8.25rem', columnGap: 1.5 }}>
          {list.map((tpl) => (
            <TemplateCard key={tpl.id} template={tpl} onClick={() => pick(tpl)} />
          ))}
        </Box>
      </>
    );
  const browse = () => {
    onClose();
    nav('/templates?tab=browse');
  };
  const toMarket = market && (
    <Button color="inherit" startIcon={<StorefrontOutlined />} onClick={browse}>
      {phone ? t('Browse') : t('Browse marketplace')}
    </Button>
  );
  return (
    <FullScreenDialog open={open} onClose={onClose} title={t('Start from template')} tools={phone && toMarket} others={!phone && toMarket} closeText={t('Close')} contentSx={{ px: 2 }}>
      {section(t('My templates'), mine)}
      {section(t('Built in'), BUILT_IN_TEMPLATES)}
    </FullScreenDialog>
  );
}
