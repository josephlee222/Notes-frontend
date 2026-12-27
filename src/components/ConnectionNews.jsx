import { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { useOnline } from '../hooks';
import { t } from '../i18n';
import { hiddenSx } from './hiddenSx';

/** Tells screen readers that the connection went away or came back, once, and not for a moment's dip. */
export default function ConnectionNews() {
  const online = useOnline();
  const [told, setTold] = useState({ online: true, text: '' });
  useEffect(() => {
    if (online === told.online) return undefined;
    const timer = setTimeout(() => setTold({ online, text: online ? t('Back online') : t("You're offline") }), 2000);
    return () => clearTimeout(timer);
  }, [online, told]);
  return (
    <Box role="status" sx={hiddenSx}>
      {told.text}
    </Box>
  );
}
