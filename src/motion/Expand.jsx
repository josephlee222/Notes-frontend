import { cloneElement, forwardRef, useRef } from 'react';
import { Transition } from 'react-transition-group';
import { useForkRef } from '@mui/material/utils';
import { reducedMotion } from './transitions';
import { TIMING } from './tokens';

/**
 * A Drawer transition that grows a panel out of the navigation rail instead of sliding it in from the
 * screen edge. It only tags the paper with its state (data-expand="exited|entering|entered|exiting");
 * expandSx() turns that into a clip-path reveal, so the look is defined once and stays on the
 * compositor-friendly path. Use it for anything that opens from the rail: the menu, the Labels panel.
 */
const Expand = forwardRef(function Expand(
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
      timeout={reducedMotion() ? 0 : TIMING.expand}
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
      {/* (The rest has what the focus trap needs to bring the focus back to the button afterwards.) */}
      {(state, { ownerState: _ownerState, ...rest }) => cloneElement(children, { ...rest, ref: handleRef, 'data-expand': state })}
    </Transition>
  );
});

export default Expand;
