import { useShell } from './shell';
import { t } from '../i18n';

/** What a link that downloads does when it is pressed: without a connection it says so, as the browser's page about it would
 *  take the place of the app. */
export function useDownload() {
  const { toast } = useShell();
  return (e) => {
    e.stopPropagation(); // (it may be on a card that does something itself)
    if (navigator.onLine) return;
    e.preventDefault();
    toast(t("You're offline"));
  };
}
