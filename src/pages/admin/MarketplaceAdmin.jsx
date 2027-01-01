import { useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { Api } from '../../api';
import Markdown from '../../components/Markdown';
import { dateOnly } from '../../format';
import { sentences, t, tn } from '../../i18n';
import GalleryAdmin from './GalleryAdmin';
import Moderation from './Moderation';

const loadTemplates = async ({ which, page }) => {
  const r = await Api.adminTemplates({ reported: which === 'reported', hidden: which === 'hidden', page });
  return { items: r.templates, more: page * r.per_page < r.total };
};

/**
 * Admin › Marketplace: the templates that people reported, or that an admin hid, and below them what people share in modules.
 *   galleries   whether there are modules in which something can be shared
 *   onChange()  something was done, so the number of reports may be another one
 */
export default function MarketplaceAdmin({ galleries, onChange }) {
  const [look, setLook] = useState({ open: false, tpl: null }); // the template that is looked at; it stays while its window closes
  const close = () => setLook((l) => ({ ...l, open: false }));
  return (
    <Box sx={{ p: 2, pb: 6, maxWidth: 720, mx: 'auto' }}>
      <Moderation
        title={galleries && t('Templates')}
        which={['reported', 'hidden']}
        load={loadTemplates}
        change={Api.moderateTemplate}
        remove={Api.deleteTemplate}
        card={(tpl) => ({
          title: tpl.title,
          facts: [tpl.author_name && t('by {name}', { name: tpl.author_name }), tn(tpl.installs, '{n} install', '{n} installs'), dateOnly(tpl.created_at)],
          look: { onClick: () => setLook({ open: true, tpl }) },
        })}
        words={{
          offline: t('The marketplace needs an internet connection.'),
          hidden: t('Hidden from the marketplace'),
          back: t('Back in the marketplace'),
          removed: t('Removed from the marketplace'),
          forGood: sentences(t("This can't be undone."), t('Existing copies stay as they are.')),
          noneHidden: t('Nothing is hidden'),
        }}
        onChange={onChange}
      />
      {galleries && <GalleryAdmin onChange={onChange} />}
      <Dialog open={look.open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="look-title">
        <DialogTitle id="look-title" sx={{ overflowWrap: 'anywhere' }}>
          {look.tpl?.title}
        </DialogTitle>
        <DialogContent dividers>
          {look.tpl?.description && (
            <Typography color="textSecondary" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
              {look.tpl.description}
            </Typography>
          )}
          <Markdown>{look.tpl?.content || ''}</Markdown>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={close}>
            {t('Close')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
