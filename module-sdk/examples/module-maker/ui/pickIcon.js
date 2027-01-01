// Choosing an icon, as one call: const icon = await pickIcon({ value: project.icon });
import { show } from 'notes-kit/react';

/** Gives { name, d } (the name of one of MUI's icons and its outline), null for no icon, or undefined when nothing was chosen. value: the one it is now. */
export async function pickIcon({ value = null } = {}) {
  const { IconPicker } = await import('./IconPicker.jsx');
  const picked = await show(IconPicker, { value });
  return picked ? picked.icon : undefined;
}
