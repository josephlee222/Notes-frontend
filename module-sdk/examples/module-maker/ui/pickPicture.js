// A picture for the project: one it has already, or a file from the device, made small enough to be kept with it.
import { PictureDialog } from '../layout/PictureDialog.jsx';

/** const path = await pickPicture(open): 'pictures/cat.webp', which is in the project then, or undefined when it was dismissed. open: what useProject() gives. */
export const pickPicture = async (open) => (await open.show(PictureDialog)) ?? undefined;
