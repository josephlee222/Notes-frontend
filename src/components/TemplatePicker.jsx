import { AppBar, Box, Button, Card, CardActionArea, Dialog, DialogActions, DialogTitle, IconButton, Toolbar, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Close from '@mui/icons-material/Close';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { BUILT_IN_TEMPLATES } from '../templates';
import { noteColor } from '../notes';
import { useModule } from '../modules/useModules';
import { t } from '../i18n';
import Markdown from './Markdown';

export function TemplateCard({ template, onClick }) {
  const theme = useTheme();
  const tint = noteColor(template.color, theme.palette.mode);
  return (
    <Card sx={{ breakInside: 'avoid', mb: 1.5, ...(tint ? { bgcolor: tint, borderColor: 'transparent' } : {}) }}>
      <CardActionArea onClick={onClick} sx={{ p: 1.75, display: 'block' }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
          {template.title || t('Untitled template')}
        </Typography>
        <Box
          aria-hidden
          sx={{
            maxHeight: '8.25rem',
            overflow: 'hidden',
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
  const full = useMediaQuery('(max-width:599px)');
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
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={full}>
      {full ? (
        <AppBar position="sticky">
          <Toolbar>
            <IconButton edge="start" color="inherit" aria-label={t('Close')} onClick={onClose}>
              <Close />
            </IconButton>
            <Typography variant="h6" sx={{ flex: 1, ml: 1 }}>
              {t('Start from a template')}
            </Typography>
            {market && (
              <Button color="inherit" startIcon={<StorefrontOutlined />} onClick={browse}>
                {t('Browse')}
              </Button>
            )}
          </Toolbar>
        </AppBar>
      ) : (
        <DialogTitle>{t('Start from a template')}</DialogTitle>
      )}
      <Box sx={{ px: 2, pb: 2, overflowY: 'auto' }}>
        {section(t('Your templates'), mine)}
        {section(t('Built in'), BUILT_IN_TEMPLATES)}
      </Box>
      {!full && (
        <DialogActions>
          {market && (
            <Button color="inherit" startIcon={<StorefrontOutlined />} onClick={browse} sx={{ mr: 'auto' }}>
              {t('Browse marketplace')}
            </Button>
          )}
          <Button color="inherit" onClick={onClose}>
            {t('Close')}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
