// The icon for a file by its ending: attachment cards in notes, and the list in Settings › Storage.
import AudiotrackOutlined from '@mui/icons-material/AudiotrackOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FolderZipOutlined from '@mui/icons-material/FolderZipOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import MovieOutlined from '@mui/icons-material/MovieOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import SlideshowOutlined from '@mui/icons-material/SlideshowOutlined';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';

const ICONS = [
  [/^pdf$/, PictureAsPdfOutlined],
  [/^(zip|rar|7z|gz|tgz|tar|bz2|xz)$/, FolderZipOutlined],
  [/^(csv|tsv|xls|xlsx|ods|numbers)$/, TableChartOutlined],
  [/^(ppt|pptx|odp|key)$/, SlideshowOutlined],
  [/^(doc|docx|odt|rtf|txt|md|pages)$/, DescriptionOutlined],
  [/^(jpe?g|png|gif|webp|avif|bmp|heic|heif|tiff?|svg)$/, ImageOutlined],
  [/^(mp4|m4v|mov|mkv|webm|avi)$/, MovieOutlined],
  [/^(mp3|m4a|m4b|aac|wav|ogg|oga|opus|weba|flac)$/, AudiotrackOutlined],
];

export default function FileIcon({ ext, ...props }) {
  const Icon = ICONS.find(([endings]) => endings.test(ext))?.[1] || InsertDriveFileOutlined;
  return <Icon {...props} />;
}
