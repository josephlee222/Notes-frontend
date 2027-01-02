import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Box, ButtonBase, Divider, IconButton, InputBase, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, SvgIcon, Tooltip, Typography, useMediaQuery } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import ExpandMore from '@mui/icons-material/ExpandMore';
import MoreVert from '@mui/icons-material/MoreVert';
import SearchIcon from '@mui/icons-material/Search';
import TopBar from '../../components/TopBar';
import { atEnd } from '../../components/edges';
import { useShell } from '../../components/shell';
import { modalOpen } from '../../backstack';
import { aside, t } from '../../i18n';
import { isComposing, isEnter, isEscape } from '../../keys';
import { DUR, EASE, transition } from '../../motion';
import { usedLast } from '../../motion/focus';
import { TAILS } from '../../noteText';
import { useLatest } from '../../useLatest';
import { useResetOn } from '../../useReset';
import { PAGE_TITLE } from '../../usePageTitle';
import { shareOut } from './bar';
import { useBackSteps } from './useBackSteps';

// The app bar of a module's page. Until the module says what it has there (bar.js), and for modules that say nothing, it
// shows the module's name like any other page.

const NO_ANSWER = 1500; // ms: a module that did nothing by then when it was told to go back or to close something never will
const LIST = 'module-bar-list';
const NOTHING = { depth: 0, actions: [], covers: 0 };

const enter = (slide) => `${DUR.medium1}ms ${EASE.emphasizedDecelerate} backwards vt-fade-in${slide ? `, ${DUR.medium1}ms ${EASE.emphasizedDecelerate} backwards ${slide}` : ''}`;
const still = { '@media (prefers-reduced-motion: reduce)': { animation: 'none', transition: 'none' } };
// The menu button turns into the arrow, and back.
const TURN = { '@keyframes bar-turn': { from: { rotate: '-90deg' } }, '@keyframes bar-turn-back': { from: { rotate: '90deg' } } };
const quiet = { color: 'text.secondary' };
const Icon = ({ path, ...rest }) => (
  <SvgIcon {...rest}>
    <path d={path} />
  </SvgIcon>
);

/** The title, in the place of the one TopBar draws: with a menu, or a line under it. (hidden: with a line under it, it is
 *  higher than the search that lies over it) */
function Face({ bar, name, menuOpen, onMenu, inset, hidden }) {
  const { title = name, subtitle, menu, menuLabel, depth } = bar;
  // Deeper into the module it comes from the right, and on the way back from the left. Another title at the same depth fades
  // in, in the same button: its menu may be open.
  const [at, setAt] = useState({ title, depth, page: 0, move: 'none', name: 0, fade: 'none' });
  if (at.depth !== depth) setAt({ ...at, title, depth, page: at.page + 1, move: enter(depth > at.depth ? 'vt-slide-from-right' : 'vt-slide-from-left'), fade: 'none' });
  else if (at.title !== title) setAt({ ...at, title, name: at.name + 1, fade: enter() });
  const text = { fontWeight: 500, lineHeight: subtitle ? 1.3 : undefined };
  const words = (
    <Box key={at.name} component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', animation: at.fade, ...still }}>
      {title}
    </Box>
  );
  return (
    <Box key={at.page} sx={{ flex: '1 1 160px', minWidth: 0, ml: inset, animation: at.move, opacity: hidden ? 0 : 1, transition: transition('opacity', DUR.short3, EASE.linear), ...still }}>
      {menu ? (
        <Typography variant="h6" component="h1" id={PAGE_TITLE} sx={{ ...text, display: 'flex' }}>
          <ButtonBase
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            title={menuLabel}
            onClick={onMenu}
            data-testid="module-bar-menu"
            sx={{ font: 'inherit', minWidth: 0, minHeight: 40, borderRadius: '20px', pl: 1.5, pr: 0.75, ml: -1.5, transition: transition('background-color', DUR.short3, EASE.linear), '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } } }}
          >
            {words}
            <ExpandMore sx={{ ...quiet, ml: 0.25, transform: menuOpen ? 'rotate(180deg)' : 'none', transition: transition('transform', DUR.short4, EASE.standard) }} />
          </ButtonBase>
        </Typography>
      ) : (
        <Typography variant="h6" component="h1" id={PAGE_TITLE} sx={{ ...text, display: 'flex' }}>
          {words}
        </Typography>
      )}
      {subtitle && (
        <Typography variant="body2" color="textSecondary" sx={{ ...TAILS, lineHeight: 1.3 }} noWrap>
          {subtitle}
        </Typography>
      )}
    </Box>
  );
}

function Action({ action, open, onPress }) {
  const { label, icon, badge, on, menu, disabled } = action;
  return (
    <Tooltip title={disabled ? '' : label}>
      <IconButton
        color="inherit"
        aria-label={badge ? aside(label, badge) : label}
        aria-pressed={on}
        aria-haspopup={menu ? 'menu' : undefined}
        aria-expanded={menu ? open : undefined}
        disabled={disabled}
        onClick={onPress}
        data-testid={`module-bar-${action.id}`}
        sx={{
          transition: `${transition(['background-color', 'color'], DUR.short4, EASE.linear)}`,
          // (40 of the 48 px, as large as the round spot behind the others when they are pressed)
          ...(on ? { color: 'primaryContainer.contrastText', '&::before': { content: '""', position: 'absolute', inset: 4, borderRadius: '50%', bgcolor: 'primaryContainer.main' } } : {}),
        }}
      >
        <Icon path={icon} sx={{ position: 'relative' }} />
        {badge && (
          <Box
            component="span"
            aria-hidden
            className="anim-pop-in"
            sx={{ position: 'absolute', top: 4, right: 4, minWidth: '1.125rem', height: '1.125rem', px: 0.5, borderRadius: '99px', bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '0.6875rem', fontWeight: 600, lineHeight: '1.125rem', textAlign: 'center' }}
          >
            {badge}
          </Box>
        )}
      </IconButton>
    </Tooltip>
  );
}

/** What is in a menu. onPick(which one) */
const menuItems = (items, onPick) => {
  const inset = items.some((i) => i.icon || i.checked != null); // (the words of all start at one line)
  // (By what they are, not by their place: the one that has the focus keeps it when another comes in above it.)
  const times = {};
  const keyOf = ({ heading, label }) => {
    const is = heading ? `# ${heading}` : label;
    times[is] = (times[is] || 0) + 1;
    return `${is} ${times[is]}`;
  };
  return items.map((i, n) =>
    i.divider ? (
      <Divider key={keyOf(i)} component="li" />
    ) : i.heading ? (
      <ListSubheader key={keyOf(i)} role="presentation" sx={{ lineHeight: '36px', bgcolor: 'transparent', position: 'static' }}>
        {i.heading}
      </ListSubheader>
    ) : (
      <MenuItem
        key={keyOf(i)}
        role={i.checked == null ? 'menuitem' : 'menuitemcheckbox'}
        aria-checked={i.checked}
        disabled={i.disabled}
        onClick={() => onPick(n)}
        sx={{ minHeight: { xs: 48, sm: 40 }, ...(i.danger ? { color: 'error.main', '& .MuiListItemIcon-root': { color: 'inherit' } } : {}) }}
      >
        {inset && <ListItemIcon>{i.icon ? <Icon path={i.icon} fontSize="small" /> : i.checked && <Check fontSize="small" />}</ListItemIcon>}
        <ListItemText disableTypography sx={{ m: 0, overflowWrap: 'anywhere' }}>
          {i.label || t('Untitled')}
        </ListItemText>
        {i.hint && (
          <Typography variant="body2" color="textSecondary" sx={{ ml: 2 }}>
            {i.hint}
          </Typography>
        )}
        {i.icon && i.checked && <Check fontSize="small" sx={{ ml: 1 }} />}
      </MenuItem>
    ),
  );
};

/** The search: a field in the bar, or where that is narrow one that lies over it for as long as it is open, beside the
 *  `buttons` actions at the end. */
function Search({ search, value, type, inputRef, wide, open, covered, buttons, onOpen, onClose, onEnter }) {
  const shut = !wide && !open;
  const placeholder = search.placeholder || t('Search');
  return (
    <Box
      role="search"
      inert={shut || covered}
      sx={{
        display: 'flex',
        alignItems: 'center',
        bgcolor: 'surface.search',
        ...(wide
          ? { flex: '1 1 160px', minWidth: 160, maxWidth: 320, height: 44, ml: 1, mr: 0.5, borderRadius: '22px', animation: enter(), transition: transition('box-shadow', DUR.short3, EASE.linear), '&:focus-within': { boxShadow: (th) => `inset 0 0 0 2px ${th.palette.primary.main}` } }
          : {
              position: 'absolute',
              top: 'calc(4px + var(--edge-t))',
              bottom: 4,
              left: 'calc(8px + var(--edge-l))',
              right: `calc(${buttons ? buttons * 48 + 8 : 8}px + var(--edge-r))`,
              borderRadius: '28px',
              opacity: shut ? 0 : 1,
              // It grows out of its button, at the end of the bar.
              clipPath: shut ? 'inset(0 0 0 70% round 28px)' : 'inset(0 0 0 0 round 28px)',
              transition: `${transition('clip-path', shut ? DUR.short4 : DUR.medium1, EASE.emphasized)}, ${transition('opacity', DUR.short3, EASE.linear)}`,
              pointerEvents: shut ? 'none' : 'auto',
            }),
        ...still,
      }}
    >
      {wide ? (
        <SearchIcon sx={{ ...quiet, ml: 1.5, mr: 1 }} />
      ) : (
        <IconButton aria-label={t('Close search')} onClick={onClose}>
          <ArrowBack />
        </IconButton>
      )}
      <InputBase
        inputRef={inputRef}
        value={value}
        onChange={(e) => type(e.target.value)}
        onFocus={onOpen}
        onKeyDown={(e) => {
          if (isEnter(e)) onEnter();
          else if (!isEscape(e)) return;
          else if (value) type('');
          else onClose();
          e.preventDefault();
          e.stopPropagation();
        }}
        placeholder={placeholder}
        sx={{ flex: 1, minWidth: 0 }}
        inputProps={{ 'aria-label': placeholder, type: 'text', enterKeyHint: 'search', autoComplete: 'off', 'data-testid': 'module-bar-search' }}
      />
      {value && (
        <IconButton
          size={wide ? 'small' : 'medium'}
          aria-label={t('Clear search')}
          onClick={() => {
            type('');
            inputRef.current?.focus();
          }}
          sx={{ mr: wide ? 0.25 : 0 }}
        >
          <Close fontSize={wide ? 'small' : 'medium'} />
        </IconButton>
      )}
    </Box>
  );
}

/** name: the module's own; bar: what it has in the app bar, or null (see useModuleFrame); onLeave() goes to another page. */
export default function ModuleBar({ name, bar, onLeave }) {
  const { rail, taken = 0 } = useShell();
  // (The bar's own width, beside the rail and the Labels panel.)
  const wide = useMediaQuery(`(min-width: ${600 + taken}px)`);
  const roomy = useMediaQuery(`(min-width: ${480 + taken}px)`);
  const now = bar || NOTHING;
  const { depth, search, actions, menu, progress } = now;

  // What it shows over its page, unless it forgot to say that this is gone (see tell).
  const [lifted, setLifted] = useState(false);
  const { covers } = now;
  useResetOn([bar?.page, covers], () => setLifted(false));
  const cover = lifted ? undefined : now.cover;

  // The keys are for the module again: here they would press the same button once more, or start a new note. Not on a
  // phone: that would bring up its keyboard again for a field that was used last in there.
  const toModule = () => {
    if (usedLast() === 'touch' || (usedLast() === 'typing' && matchMedia('(hover: none)').matches)) document.activeElement?.blur?.();
    else bar?.focus();
  };

  // What is typed goes to the module, which has the last word on what the field says; but not before it has seen it all.
  const [typed, setTyped] = useState({ text: '', n: 0 });
  useResetOn([bar?.page], () => setTyped({ text: '', n: 0 }));
  const text = !search ? '' : search.seen >= typed.n ? search.value : typed.text;
  const type = (next) => {
    const n = typed.n + 1;
    setTyped({ text: next, n });
    bar.press('search', { text: next, n });
  };
  const field = useRef(null);
  const [opened, setOpened] = useState(false);
  useResetOn([!search, bar?.page], () => setOpened(false));
  const searching = !!search && !wide && (opened || !!text); // (a search that is on is never out of sight)
  const openSearch = () => {
    if (!search || cover) return;
    // (At once: phones bring up the keyboard only for a field that gets the focus in the same moment as the press.)
    flushSync(() => setOpened(true));
    field.current?.focus();
    field.current?.select();
  };
  const closeSearch = () => {
    if (text) type('');
    setOpened(false);
    toModule();
  };

  const [shown, more] = shareOut(actions, wide ? 5 : (roomy ? 4 : 3) - (search ? 1 : 0));
  const searchBox = search && <Search search={search} value={text} type={type} inputRef={field} wide={wide} open={searching} covered={!!cover} buttons={shown.length + (more.length ? 1 : 0)} onOpen={() => setOpened(!wide)} onClose={closeSearch} onEnter={toModule} />;

  // { id: 'menu', 'more' or 'action/<id>', el: its button, place: where that is, keys: whether it was opened with them, n: the
  // item that was pressed last, of those that leave it open }. It stays while the menu closes.
  const [at, setAt] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const placeOf = (id) => [bar?.page, depth, id === 'menu' ? !!menu : id === 'more' ? more.length > 0 : shown.some((a) => `action/${a.id}` === id)].join();
  const openMenu = (id, el) => {
    setAt({ id, el, place: placeOf(id), keys: usedLast() === 'keys' });
    setMenuOpen(true);
  };
  const [stayed, setStayed] = useState(null); // the button that kept the focus when it was pressed: { id, depth }
  const run = (id, stay) => {
    // (First: a dialog that the module opens now takes the focus.)
    const stays = stay && usedLast() === 'keys';
    setStayed(stays ? { id, depth } : null);
    if (!stays) toModule();
    bar.press(id);
  };
  const press = (a, el, stay = a.stay) => (a.menu ? openMenu(`action/${a.id}`, el) : run(`action/${a.id}`, stay));
  // It may switch itself off, like Undo with nothing left to undo, and then the keys would be for nothing at all.
  useLayoutEffect(() => {
    if (!stayed || usedLast() !== 'keys' || (stayed.depth === depth && actions.some((a) => `action/${a.id}` === stayed.id && !a.disabled))) return;
    const on = document.activeElement;
    if (on === document.body || on.matches(':disabled')) bar?.focus();
  }, [stayed, actions, depth, bar]);
  const given = at?.id === 'menu' ? menu : actions.find((a) => `action/${a.id}` === at?.id)?.menu;
  const items = at?.id === 'more' ? more.map((a) => ({ label: a.label, icon: a.icon, hint: a.badge, checked: a.menu ? undefined : a.on, disabled: a.disabled })) : given;
  const pick = (n) => {
    if (items[n].stay) {
      setAt({ ...at, n });
      bar.press(`${at.id}/${n}`);
      return;
    }
    // Closed first, as an open menu keeps the focus to itself.
    flushSync(() => setMenuOpen(false));
    if (at.id === 'more') press(more[n], at.el, false);
    else run(`${at.id}/${n}`);
  };
  // It closes when its button is gone or somewhere else, or when there is nothing in it any more.
  const [dropped, setDropped] = useState(0);
  if (menuOpen && (!items?.length || at.place !== placeOf(at.id))) {
    setMenuOpen(false);
    setDropped(dropped + 1);
  }
  const home = useLatest(toModule);
  useLayoutEffect(() => {
    if (dropped) home.current();
  }, [dropped, home]);
  // The item that was pressed may be gone, or have another name: then the keys are on the one in its place.
  useLayoutEffect(() => {
    if (!menuOpen || document.activeElement !== document.body) return;
    const list = document.getElementById(LIST);
    let el = list?.children[at.n];
    while (el && !el.matches('[role^=menuitem]:not(.Mui-disabled)')) el = el.nextElementSibling;
    (el || list)?.focus();
  }, [menuOpen, at, bar]);
  const isOpen = (id) => menuOpen && at?.id === id;

  // "/" goes to the module's search rather than to the search of all notes, wherever in the app the focus is. (In the
  // frame the module hears the key itself, and asks for its search.)
  const find = now.find || 0;
  const go = useLatest(openSearch);
  const found = useRef(find);
  useEffect(() => {
    // (Not in here: React can't draw the open field at once then, and one that is shut takes no focus.)
    if (find > found.current) setTimeout(() => go.current());
    found.current = find;
  }, [find, go]);
  const searches = !!search;
  useEffect(() => {
    if (!searches) return undefined;
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || isComposing(e) || modalOpen() || e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      e.preventDefault(); // (App.jsx leaves it alone then)
      go.current();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [searches, go]);

  // The module does the going back, and the closing of what it shows over its page. When it was told to and nothing came of
  // it, it hangs or has a mistake in it, and the next press does without it.
  const told = useRef(0);
  useEffect(() => {
    told.current = 0;
  }, [bar]);
  const tell = (id, orElse) => {
    if (told.current && performance.now() - told.current > NO_ANSWER) return orElse();
    told.current ||= performance.now();
    toModule();
    return bar.press(id);
  };
  const uncover = () => tell('cover', () => setLifted(true));
  // (An open search is a step too, over the page and under what covers it.)
  useBackSteps(depth + (searching ? 1 : 0) + (cover ? covers : 0), () => (searching && !cover ? closeSearch() : bar.press('back')), bar);
  const [moved, setMoved] = useState(false); // (the first time it is there, the button just is)
  if (depth && !moved) setMoved(true);

  return (
    <Box sx={{ display: 'contents', ...TURN, '& .MuiIconButton-edgeStart svg': moved ? { animation: enter(depth ? 'bar-turn' : 'bar-turn-back'), ...still } : undefined }}>
      <TopBar
        title={now.title && now.title !== name ? `${now.title} - ${name}` : name}
        face={<Face bar={now} name={name} menuOpen={isOpen('menu')} onMenu={(e) => openMenu('menu', e.currentTarget)} inset={depth || !rail ? 1 : 0} hidden={searching} />}
        tinted={now.scrolled}
        inert={!!cover}
        under={searching}
        back={depth > 0}
        onBack={() => tell('back', onLeave)}
        over={
          <>
            {!wide && searchBox}
            <Progress value={progress} />
            {/* While the module has a menu or a dialog open, a press on the bar closes that, and nothing else. A right click closes menus only. */}
            <Box
              onClick={uncover}
              onContextMenu={(e) => cover === 'clear' && (e.preventDefault(), uncover())}
              data-testid="module-bar-cover"
              sx={{ position: 'absolute', inset: 0, zIndex: 2, bgcolor: 'rgba(0,0,0,.4)', opacity: cover === 'dim' ? 1 : 0, pointerEvents: cover ? 'auto' : 'none', transition: transition('opacity', DUR.short4, EASE.linear), ...still }}
            />
          </>
        }
      >
        {wide && searchBox}
        <Box key={depth} sx={{ display: 'flex', flex: 'none', mr: -1.5, animation: bar ? enter() : 'none', ...still }}>
          {search && !wide && (
            <IconButton color="inherit" aria-label={search.placeholder || t('Search')} inert={searching} onClick={openSearch} data-testid="module-bar-find">
              <SearchIcon />
            </IconButton>
          )}
          {shown.map((a) => (
            <Action key={a.id} action={a} open={isOpen(`action/${a.id}`)} onPress={(e) => press(a, e.currentTarget)} />
          ))}
          {more.length > 0 && (
            <Tooltip title={t('More actions')}>
              <IconButton color="inherit" aria-label={t('More actions')} aria-haspopup="menu" aria-expanded={isOpen('more')} onClick={(e) => openMenu('more', e.currentTarget)} data-testid="module-bar-more">
                <MoreVert />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </TopBar>
      {at && (
        <Menu
          key={at.id}
          anchorEl={at.el}
          open={menuOpen && !!items?.length}
          disableRestoreFocus
          onClose={(e) => {
            flushSync(() => setMenuOpen(false));
            if (e?.type === 'keydown' && at.keys) at.el.focus();
            else toModule();
          }}
          {...(at.id === 'menu' ? {} : atEnd)}
          slotProps={{
            paper: { sx: { minWidth: 220, maxWidth: 'min(360px, calc(100vw - 32px))', borderRadius: '16px' } },
            list: { id: LIST, 'aria-label': at.id === 'menu' ? now.menuLabel || now.title || name : at.id === 'more' ? t('More actions') : actions.find((a) => `action/${a.id}` === at.id)?.label },
          }}
        >
          {menuItems(items || [], pick)}
        </Menu>
      )}
    </Box>
  );
}

/** How far the module is, as a thin line along the bottom of the bar. */
function Progress({ value }) {
  const on = value != null;
  return (
    <Box
      role={on ? 'progressbar' : undefined}
      aria-label={on ? t('Progress') : undefined}
      aria-valuenow={on ? Math.round(value * 100) : undefined}
      sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, overflow: 'hidden', '@media (forced-colors: active)': { height: 4, borderTop: on ? '1px solid' : 'none' }, bgcolor: 'action.hover', opacity: on ? 1 : 0, transition: transition('opacity', DUR.short4, EASE.linear), pointerEvents: 'none', ...still }}
    >
      <Box sx={{ height: '100%', bgcolor: 'primary.main', borderRadius: '0 2px 2px 0', transformOrigin: 'left', transform: `scaleX(${value || 0})`, transition: transition('transform', DUR.medium2, EASE.standard), '@media (forced-colors: active)': { forcedColorAdjust: 'none', bgcolor: 'Highlight' }, ...still }} />
    </Box>
  );
}
