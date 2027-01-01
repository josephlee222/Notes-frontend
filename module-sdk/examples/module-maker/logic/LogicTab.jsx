// What a screen does: with blocks or as code, and the module running beside it.
import { lazy, Suspense } from 'react';
import { Box, Button, Typography } from '@mui/material';
import CodeRounded from '@mui/icons-material/CodeRounded';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { confirm, Load, t } from 'notes-kit/react';
import { codeOf } from '../model/logic.js';
import { setLogic } from '../model/project.js';
import { PreviewPane } from '../preview/PreviewPane.jsx';
import { useProject } from '../state/useProject.jsx';
import { Segments, Tools, useVeryWide, useWide } from '../ui/controls.jsx';
import { ScreenPicker } from '../ui/ScreenPicker.jsx';

const BlocksEditor = lazy(() => import('../blocks/BlocksEditor.jsx'));
const CodeEditor = lazy(() => import('../code/CodeEditor.jsx'));

export default function LogicTab() {
  const { project, change, view, setView } = useProject();
  const wide = useWide();
  const roomy = useVeryWide();
  const name = view.logic || view.screen; // a screen, 'shared' or a file ('week.js')
  const isFile = name.includes('.');
  const logic = project.logic[name];
  const use = isFile ? 'code' : (logic?.use ?? 'blocks');
  const shown = use === 'code' ? 'code' : view.asCode ? 'code' : 'blocks';

  async function turn(to) {
    if (to === shown) return;
    if (use === 'blocks') return void setView({ asCode: to === 'code' });
    // Code isn't made into blocks: those that were there before are what one goes back to.
    const go = !logic.text.trim() || (await confirm({ title: t('Go back to blocks?'), text: logic.blocks ? t('The blocks are as they were when you went on in code. What you wrote since then goes; Undo brings it back.') : t('This screen starts again with no blocks. The code goes; Undo brings it back.'), ok: t('Go back') }));
    if (!go) return;
    setView({ asCode: false });
    change((p) => setLogic(p, name, { use: 'blocks', text: '' }));
  }
  const goOnInCode = () => {
    setView({ asCode: false });
    change((p) => setLogic(p, name, { use: 'code', text: codeOf(p, name).code }));
  };
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
      <Tools>
        <ScreenPicker shared />
        {!isFile && (
          <Segments
            small={!wide}
            label={t('Blocks or code')}
            value={shown}
            onChange={turn}
            options={[
              { value: 'blocks', label: t('Blocks'), icon: wide ? ExtensionOutlined : null },
              { value: 'code', label: t('Code'), icon: wide ? CodeRounded : null },
            ]}
          />
        )}
      </Tools>
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        {shown === 'code' && use === 'blocks' && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, pl: 2.5, pr: 1.5, py: 1, flexWrap: 'wrap', borderBottom: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
            <Typography variant="body2" sx={{ flex: '1 1 240px' }}>
              {t('This is what the blocks do. It follows them.')}
            </Typography>
            <Button size="small" onClick={goOnInCode}>
              {t('Go on in code')}
            </Button>
          </Box>
        )}
        <Suspense fallback={<Load from={{ loading: true }} />}>
          {shown === 'code' ? <CodeEditor key={`${name} ${use}`} name={name} readOnly={use === 'blocks'} /> : <BlocksEditor key={name} name={name} />}
        </Suspense>
      </Box>
      {roomy && <PreviewPane sx={{ width: 'min(400px, 32vw)', flex: 'none', borderLeft: 1, borderColor: 'divider' }} />}
    </Box>
  );
}
