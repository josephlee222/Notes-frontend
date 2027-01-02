// "Describe it" on the first page. What it opens is only fetched then.
import { useState } from 'react';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import { openPage, show, snack, t, trouble } from 'notes-kit/react';
import { WideCard } from './WideCard.jsx';

export function DescribeCard() {
  const [coming, setComing] = useState(false);
  async function open() {
    if (coming) return;
    setComing(true);
    try {
      const { begin, DescribeSheet } = await import('../describe/DescribeSheet.jsx');
      const talk = await begin();
      setComing(false);
      const key = await show(DescribeSheet, { talk });
      if (key) openPage('project', { id: key });
    } catch (e) {
      setComing(false);
      snack(trouble(e, t("Couldn't load. Try again.")));
    }
  }
  return <WideCard first icon={AutoAwesomeOutlined} title={t('Create with AI')} text={t('Describe your module to AI')} coming={coming} onClick={open} />;
}
