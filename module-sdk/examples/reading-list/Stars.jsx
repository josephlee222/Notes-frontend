import { Rating } from '@mui/material';
import { t, tn } from 'notes-kit/react';

/** MUI's stars. What a screen reader says of them is English in every language, unless it is given. */
export const Stars = (props) => <Rating getLabelText={(n) => tn(n, '{n} star', '{n} stars')} emptyLabelText={t('No stars')} {...props} />;
