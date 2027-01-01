// The icons of parts, data and places: the catalogue only has their names, so that it can be read without any of this.
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import AddAPhotoOutlined from '@mui/icons-material/AddAPhotoOutlined';
import AddCircleOutlineOutlined from '@mui/icons-material/AddCircleOutlineOutlined';
import ArrowDropDownCircleOutlined from '@mui/icons-material/ArrowDropDownCircleOutlined';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CheckBoxOutlined from '@mui/icons-material/CheckBoxOutlined';
import Crop169Outlined from '@mui/icons-material/Crop169Outlined';
import DonutLargeOutlined from '@mui/icons-material/DonutLargeOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import FormatListBulletedOutlined from '@mui/icons-material/FormatListBulletedOutlined';
import GridViewOutlined from '@mui/icons-material/GridViewOutlined';
import HighlightAltOutlined from '@mui/icons-material/HighlightAltOutlined';
import HorizontalRuleOutlined from '@mui/icons-material/HorizontalRuleOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import LinearScaleOutlined from '@mui/icons-material/LinearScaleOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import PinOutlined from '@mui/icons-material/PinOutlined';
import RadioButtonCheckedOutlined from '@mui/icons-material/RadioButtonCheckedOutlined';
import ShowChartOutlined from '@mui/icons-material/ShowChartOutlined';
import SmartButtonOutlined from '@mui/icons-material/SmartButtonOutlined';
import StarBorderOutlined from '@mui/icons-material/StarBorderOutlined';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import TableRowsOutlined from '@mui/icons-material/TableRowsOutlined';
import TabOutlined from '@mui/icons-material/TabOutlined';
import TextFieldsOutlined from '@mui/icons-material/TextFieldsOutlined';
import TimerOutlined from '@mui/icons-material/TimerOutlined';
import TitleOutlined from '@mui/icons-material/TitleOutlined';
import ToggleOnOutlined from '@mui/icons-material/ToggleOnOutlined';
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import VerticalSplitOutlined from '@mui/icons-material/VerticalSplitOutlined';
import ViewAgendaOutlined from '@mui/icons-material/ViewAgendaOutlined';
import ViewDayOutlined from '@mui/icons-material/ViewDayOutlined';
import ViewKanbanOutlined from '@mui/icons-material/ViewKanbanOutlined';
import ViewWeekOutlined from '@mui/icons-material/ViewWeekOutlined';
import WebAssetOutlined from '@mui/icons-material/WebAssetOutlined';
import { KINDS, placeOf, tileOf } from '../model/catalogue.js';

const ICONS = {
  ...{ AccountTreeOutlined, AddAPhotoOutlined, AddCircleOutlineOutlined, ArrowDropDownCircleOutlined, BarChartOutlined, CalendarMonthOutlined, CheckBoxOutlined, Crop169Outlined, DonutLargeOutlined, EventOutlined, FormatListBulletedOutlined, GridViewOutlined },
  ...{ HighlightAltOutlined, HorizontalRuleOutlined, ImageOutlined, LinearScaleOutlined, NotesOutlined, PinOutlined, RadioButtonCheckedOutlined, ShowChartOutlined, SmartButtonOutlined, StarBorderOutlined, StickyNote2Outlined, TableRowsOutlined },
  ...{ TabOutlined, TextFieldsOutlined, TimerOutlined, TitleOutlined, ToggleOnOutlined, TouchAppOutlined, TuneOutlined, VerticalSplitOutlined, ViewAgendaOutlined, ViewDayOutlined, ViewKanbanOutlined, ViewWeekOutlined, WebAssetOutlined },
};
/** The icon with this name in the catalogue. */
export const iconNamed = (name) => ICONS[name] || HighlightAltOutlined;
export const iconOfPart = (part) => iconNamed(tileOf(part).icon);
export const iconOfData = (kind) => iconNamed(KINDS.find((k) => k.kind === kind)?.icon);
export const iconOfPlace = (id) => iconNamed(placeOf(id)?.icon);
