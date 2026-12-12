// The highlighter with the common languages only (the same set the reading view uses). A module of
// its own so the dynamic import below can drop lowlight's every-language bundle.
import { common, createLowlight } from 'lowlight';

export default () => createLowlight(common);
