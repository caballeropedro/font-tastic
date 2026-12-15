import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { MoveHorizontal } from 'lucide-react';

type Point = { x: number; y: number };

/** Mouse lock provides relative motion beyond the viewport. Touch, pen and
 * browsers that deny lock keep the normal captured pointer drag. */
export function useScrubDrag() {
  const [cursor, setCursor] = useState<Point | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  function start(event: ReactPointerEvent<HTMLElement>, onDelta: (dx: number) => void) {
    const { currentTarget: handle, pointerId, pointerType, clientX, clientY } = event;
    stop.current?.();
    handle.setPointerCapture(pointerId);
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    let previousX = clientX;
    let x = clientX;
    let requested = false;
    let locked = false;

    function finish() {
      listeners.abort();
      stop.current = null;
      if (document.pointerLockElement === handle) document.exitPointerLock();
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
      setCursor(null);
    }
    stop.current = finish;

    function showCursor() {
      const width = window.innerWidth;
      x = ((x % width) + width) % width;
      setCursor({ x, y: clientY });
    }

    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === handle) {
        locked = true;
        showCursor();
      } else if (locked) {
        finish();
      }
    }, options);

    window.addEventListener('pointermove', (move) => {
      if (move.pointerId !== pointerId) return;
      const relative = document.pointerLockElement === handle;
      const dx = relative ? move.movementX : move.clientX - previousX;
      previousX = move.clientX;
      if (!dx) return;
      x += dx;
      onDelta(dx);
      if (relative) {
        showCursor();
      } else if (!requested && pointerType === 'mouse' && Math.abs(x - clientX) >= 2 &&
                 handle.requestPointerLock && !document.pointerLockElement) {
        // Start on drag, so clicks and double-click reset never lock the mouse.
        requested = true;
        try {
          handle.requestPointerLock()?.then(() => {
            // The user can release the button before the browser grants lock.
            if (listeners.signal.aborted && !stop.current && document.pointerLockElement === handle) {
              document.exitPointerLock();
            }
          }).catch(() => { /* Continue with pointer capture. */ });
        } catch { /* Pointer lock may be disabled in an embedded page. */ }
      }
    }, options);

    const end = (e: PointerEvent) => {
      if (e.pointerId === pointerId) finish();
    };
    window.addEventListener('pointerup', end, options);
    window.addEventListener('pointercancel', end, options);
    window.addEventListener('blur', finish, options);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        finish();
      }
    }, options);
  }

  const indicator = cursor && createPortal(
    <MoveHorizontal
      aria-hidden="true"
      className="ft-scrub-cursor"
      data-ft-dynamic=""
      size={22}
      style={{
        position: 'fixed', pointerEvents: 'none', zIndex: 2147483647,
        top: cursor.y, left: cursor.x, transform: 'translate(-50%, -50%)',
        color: 'white', filter: 'drop-shadow(0 0 1px black) drop-shadow(0 0 1px black)'
      }}
    />,
    document.body
  );

  return { start, indicator };
}
