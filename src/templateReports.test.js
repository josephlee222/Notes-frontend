import { expect, it } from 'vitest';
import { OTHER, readReport, reportOf } from './templateReports';

it('reads the reason and what was written about it', () => {
  expect(readReport(reportOf('Spam or advertising', ' Sells shoes '))).toEqual({ reason: 'Spam or advertising', text: 'Sells shoes' });
  expect(readReport('Something of their own')).toEqual({ reason: 'No reason given', text: 'Something of their own' });
});
it('knows the reasons that had another name when they were sent', () => {
  expect(readReport('Something else\nIt is a copy')).toEqual({ reason: OTHER, text: 'It is a copy' });
  expect(readReport('Inappropriate or spam')).toEqual({ reason: 'Inappropriate or spam', text: '' });
});
