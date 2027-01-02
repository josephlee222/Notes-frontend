import { Box } from '@mui/material';
import { Link } from 'react-router-dom';
import { dateOnly } from '../../format';
import { useOnline } from '../../hooks';
import { localized, sentences, t, tn } from '../../i18n';
import { AdminGallery, galleryPath } from '../../modules/galleryAdmin';
import { useLoad } from '../../useReset';
import Moderation from './Moderation';

const load = async (what) => {
  const { items, total, page, per_page } = await AdminGallery.list(what);
  return { items, more: page * per_page < total };
};
const card = (item) => ({
  title: localized(item, 'title'),
  facts: [localized(item.module, 'name'), t('by {name}', { name: item.author }), tn(item.takes, '{n} copy', '{n} copies'), dateOnly(item.updated_at), item.hidden && t('Hidden')],
  text: localized(item, 'description'),
  look: { component: Link, to: galleryPath(item.module.id, item.id) },
});

/** Admin › Marketplace › From modules: what people share in all modules. Not there while nobody has shared anything. */
export default function GalleryAdmin({ onChange }) {
  const online = useOnline();
  const { data: shared } = useLoad(online, () => AdminGallery.list({ perPage: 1 }).then((r) => r.total), []);
  if (!shared) return null;
  return (
    <Box sx={{ mt: 5 }}>
      <Moderation
        title={t('Module gallery')}
        which={['reported', 'hidden', 'all']}
        search={t('Search')}
        load={load}
        change={AdminGallery.change}
        remove={AdminGallery.remove}
        card={card}
        words={{
          offline: t("You're offline"),
          hidden: t('Hidden', { ctx: 'gallery' }),
          back: t('Restored to gallery'),
          removed: t('Deleted', { ctx: 'gallery' }),
          forGood: sentences(t("This can't be undone."), t("Existing copies aren't affected.")),
          noneHidden: t('No hidden items', { ctx: 'gallery' }),
        }}
        onChange={onChange}
      />
    </Box>
  );
}
