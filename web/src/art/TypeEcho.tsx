import './art.css';
import { CSSProperties } from 'react';

// The outlines and the ink share a real variable font, so the counters and
// terminals change shape together as the visitor steps through the demo.
export function TypeEcho({ step }: { step: number }) {
  return (
    <div className="type-echo" aria-hidden="true" data-ft-dynamic="">
      {['a', '&'].map((char, side) => (
        <div key={char} className="echo-stack" style={{
          '--weight': 450 + (side ? 3 - step : step) * 115,
          '--turn': `${side ? 14 - step * 9 : -17 + step * 8}deg`
        } as CSSProperties}>
          {[6, 5, 4, 3, 2, 1, 0].map(layer => (
            <i key={layer} style={{ '--layer': layer } as CSSProperties}>{char}</i>
          ))}
        </div>
      ))}
    </div>
  );
}
