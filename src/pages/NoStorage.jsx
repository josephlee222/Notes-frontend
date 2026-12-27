import { t } from '../i18n';

// The page behind it has the theme chosen in Settings, or else the device's (index.html).
const colorScheme = document.documentElement.dataset.theme || 'light dark';
const BOX = { colorScheme, color: 'CanvasText', maxWidth: 420, margin: '20vh auto 0', padding: 24, font: '16px/1.5 Roboto, system-ui, sans-serif', textAlign: 'center', textWrap: 'balance' };
const BUTTON = { font: 'inherit', fontWeight: 500, padding: '10px 24px', marginTop: 8, border: 0, borderRadius: 24, background: '#FFC107', color: '#261900', cursor: 'pointer' };

/** Instead of the app, when the browser doesn't let it keep notes on the device. Plain, so that it always shows. */
export default function NoStorage() {
  return (
    <main style={BOX}>
      <h1 style={{ fontSize: 22, fontWeight: 600 }}>{t("Your browser doesn't let this app store notes")}</h1>
      <p>{t('It keeps your notes on this device so they open at once and work offline. Allow cookies and site data for this site, leave private browsing, or free up space on the device, then try again.')}</p>
      <button type="button" onClick={() => window.location.reload()} style={BUTTON}>
        {t('Try again')}
      </button>
    </main>
  );
}
