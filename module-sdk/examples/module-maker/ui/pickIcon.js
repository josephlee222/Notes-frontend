// Choosing an icon, as one call: const icon = await pickIcon({ value: project.icon });
import { show } from 'notes-kit/react';

/** Gives { name, d } (the name of one of MUI's icons and its outline), null for no icon, or undefined when nothing was chosen. value: the one it is now; needed: there has to be one. */
export async function pickIcon({ value = null, needed = false } = {}) {
  const { IconPicker } = await import('./IconPicker.jsx');
  const picked = await show(IconPicker, { value, needed });
  return picked ? picked.icon : undefined;
}
