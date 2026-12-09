import { cloneElement, forwardRef, useRef } from 'react';
import { Transition } from 'react-transition-group';
import { useForkRef } from '@mui/material/utils';
import { RAIL_EXPAND, reducedMotion } from '../motion';

/**
 * A Drawer transition that grows the panel out of the navigation rail instead of sliding it in.
 * It only tags the paper with its state (data-rail="exited|entering|entered|exiting"); the paper's
 * styles turn that into a clip-path reveal, so the animation stays on the compositor-friendly path
 * and the look is defined in one place.
 */
const RailExpand = forwardRef(function RailExpand(
  // `direction`, `easing` and `timeout` come from Drawer for Slide; they are taken out so they don't reach the DOM.
  { in: inProp, appear = true, children, onEnter, onEntered, onExit, onExited, direction: _direction, easing: _easing, timeout: _timeout, ...other },
  ref,
) {
  const nodeRef = useRef(null);
  const handleRef = useForkRef(nodeRef, children.props.ref, ref);
  return (
    <Transition
      nodeRef={nodeRef}
      in={inProp}
      appear={appear}
      timeout={reducedMotion() ? 0 : RAIL_EXPAND}
      onEnter={(appearing) => {
        // Commit the collapsed state before it changes, or the browser skips the transition.
        nodeRef.current?.getBoundingClientRect();
        onEnter?.(nodeRef.current, appearing);
      }}
      onEntered={(appearing) => onEntered?.(nodeRef.current, appearing)}
      onExit={() => onExit?.(nodeRef.current)}
      onExited={() => onExited?.(nodeRef.current)}
      {...other}
    >
      {(state) => cloneElement(children, { ref: handleRef, 'data-rail': state })}
    </Transition>
  );
});

export default RailExpand;
