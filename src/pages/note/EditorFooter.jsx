import { Button, Chip, Divider, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import AddRounded from '@mui/icons-material/AddRounded';
import NotesRounded from '@mui/icons-material/NotesRounded';
import { UploadRing } from '../../uploads/UploadProgress';
import { t } from '../../i18n';

// The note's bottom bar: link suggestions while typing [[, the Insert button and the format tools
// (`tools`: { id, label, icon, run, on, disabled } or { id, divider: true }). Sits above an on-screen keyboard.
export default function EditorFooter({ className, barTint, noteId, tools, rich, checklistMode, onTextMode, onInsert, suggest, suggestions, onPick, isNewTitle }) {
  const theme = useTheme();
  return (
    <Paper
      className={className}
      square
      elevation={6}
      sx={{
        position: 'sticky',
        // Above an on-screen keyboard where the browser doesn't resize the page (keyboardInset.js).
        bottom: 'var(--kb-inset, 0px)',
        pb: 'env(safe-area-inset-bottom)',
        borderTop: 1,
        borderColor: 'divider',
        borderRadius: 0,
        transition: 'background-color 250ms linear',
        ...(barTint ? { bgcolor: barTint, backgroundImage: 'none' } : {}),
      }}
    >
      {suggest && (
        <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', px: 1.5, pt: 1, maxWidth: 860, mx: 'auto' }} aria-label={t('Link suggestions')}>
          {suggestions.map((n) => (
            <Chip key={n.id} label={n.title} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(n.title)} color="primary" variant="outlined" />
          ))}
          {suggest.query.trim() && isNewTitle(suggest.query) && (
            <Chip label={t('New: {title}', { title: suggest.query.trim() })} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(suggest.query.trim())} variant="outlined" />
          )}
          {!suggestions.length && !suggest.query.trim() && (
            <Typography variant="caption" color="text.secondary" sx={{ py: 0.5 }}>
              {t('Type a note title to link it')}
            </Typography>
          )}
        </Stack>
      )}
      <Stack
        direction="row"
        sx={{
          px: 0.5,
          py: 0.25,
          maxWidth: 860,
          mx: 'auto',
          alignItems: 'center',
          justifyContent: { xs: 'space-between', sm: 'flex-start' },
          // The buttons after the divider are in the Insert menu too: they go when a side panel leaves no room.
          containerType: 'inline-size',
          '@container (max-width: 659px)': { '& > [role=separator], & > [role=separator] ~ *': { display: 'none' } },
        }}
      >
        <Tooltip title={t('Insert')}>
          <IconButton
            aria-label={t('Insert')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onInsert}
            sx={
              barTint
                ? { bgcolor: alpha(theme.palette.text.primary, 0.1), color: 'text.primary', borderRadius: '14px', '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.14) } }
                : { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderRadius: '14px', '&:hover': { bgcolor: 'primaryContainer.main' } }
            }
          >
            <UploadRing noteId={noteId}>
              <AddRounded />
            </UploadRing>
          </IconButton>
        </Tooltip>
        {checklistMode && (
          <Button
            color="inherit"
            startIcon={<NotesRounded />}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onTextMode}
            sx={{ ml: 'auto', color: 'text.secondary', fontWeight: 500 }}
          >
            {t('Edit as text')}
          </Button>
        )}
        {!checklistMode &&
        tools.map((tool) => tool.divider ? <Divider key={tool.id} orientation="vertical" flexItem sx={{ mx: 0.5, my: 1.5 }} /> : (
          <Tooltip key={tool.id} title={tool.label}>
            <span>
              <IconButton
                aria-label={tool.label}
                aria-pressed={rich ? !!tool.on : undefined}
                disabled={tool.disabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={tool.run}
                sx={tool.on ? { color: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.12), '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.18) } } : undefined}
              >
                {tool.icon}
              </IconButton>
            </span>
          </Tooltip>
        ))}
      </Stack>
    </Paper>
  );
}
