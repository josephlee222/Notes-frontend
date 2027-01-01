import { Box } from '@mui/material';
import { Link } from 'react-router-dom';
import { dateOnly } from '../../format';
import { useOnline } from '../../hooks';
import { localized, t, tn } from '../../i18n';
import { AdminGallery, galleryPath } from '../../modules/galleryAdmin';
import { useLoad } from '../../useReset';
import Moderation from './Moderation';

const load = async (what) => {
  const { items, total, page, per_page } = await AdminGallery.list(what);
  return { items, more: page * per_page < total };
};
const card = (item) => ({
  title: localized(item, 'title'),
  facts: [localized(item.module, 'name'), t('by {name}', { name: item.author }), tn(item.takes, 'taken {n} time', 'taken {n} times'), dateOnly(item.updated_at), item.hidden && t('Hidden')],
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
        title={t('From modules')}
        which={['reported', 'hidden', 'all']}
        search={t('Search what people shared')}
        load={load}
        change={AdminGallery.change}
        remove={AdminGallery.remove}
        card={card}
        words={{
          offline: t('This needs an internet connection.'),
          hidden: t('Hidden from the gallery'),
          back: t('Back in the gallery'),
          removed: t('Removed from the gallery'),
          forGood: t('It is gone from the gallery for good. Who took it keeps their copy.'),
          reported: t('When someone reports what was shared in a module, it shows up here.'),
          noneHidden: t('Nothing is hidden', { ctx: 'gallery' }),
          kept: t('What you hide from a gallery is kept here. Who shared it still sees it.'),
        }}
        onChange={onChange}
      />
    </Box>
  );
}
