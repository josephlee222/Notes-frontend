// The icon of what a problem is about.
import AttachFileOutlined from '@mui/icons-material/AttachFileOutlined';
import CodeRounded from '@mui/icons-material/CodeRounded';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WebAssetOutlined from '@mui/icons-material/WebAssetOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import SmartphoneOutlined from '@mui/icons-material/SmartphoneOutlined';
import SmartButtonOutlined from '@mui/icons-material/SmartButtonOutlined';
import TranslateOutlined from '@mui/icons-material/TranslateOutlined';
import { iconNamed } from '../layout/icons.js';

const ICONS = { about: InfoOutlined, places: WebAssetOutlined, data: StorageOutlined, files: AttachFileOutlined, permissions: ShieldOutlined, words: TranslateOutlined, blocks: ExtensionOutlined, code: CodeRounded, screen: SmartphoneOutlined, bar: SmartButtonOutlined };
/** icon: one of these, or the name of an icon as the catalogue has it. */
export const problemIcon = (icon) => ICONS[icon] || iconNamed(icon);
