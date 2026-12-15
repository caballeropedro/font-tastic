import { useCallback, useId, useLayoutEffect, useRef, useState, CSSProperties } from 'react';
import { ArrowUpLeft, Check, RotateCcw } from 'lucide-react';
import { FontOption } from './fonts';

const EXAMPLES = [
  'Ship it Friday',
  'Pricing that grows with you',
  'Welcome back, Ana',
  'Nothing here yet'
];

const WEIGHTS = [400, 500, 600, 700];

const DEFAULTS = { weight: 500, spacing: -0.05, scale: 1 };

function Slider({ label, value, min, max, step, display, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="ui-row">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        style={{ '--fill': `${100 * (value - min) / (max - min)}%` } as CSSProperties}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
      <output htmlFor={id}>{display}</output>
    </div>
  );
}

export function TypeLine({ heading }: { heading: FontOption }) {
  const inputId = useId();
  const [text, setText] = useState(EXAMPLES[0]);
  const [weight, setWeight] = useState(DEFAULTS.weight);
  const [spacing, setSpacing] = useState(DEFAULTS.spacing);
  const [scale, setScale] = useState(DEFAULTS.scale);

  const sectionRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);

  // Long text shrinks to stay on one line instead of running off the edge.
  const fit = useCallback(() => {
    const section = sectionRef.current;
    const field = fieldRef.current;
    const measure = measureRef.current;
    if (!section || !field || !measure) return;
    const available = field.clientWidth;
    const needed = measure.offsetWidth;
    const ratio = needed > available && needed > 0 ? Math.max(0.3, available / needed) : 1;
    section.style.setProperty('--line-fit', ratio.toFixed(3));
  }, []);

  useLayoutEffect(() => {
    fit();
    let cancelled = false;
    document.fonts?.ready.then(() => !cancelled && fit());
    document.fonts
      ?.load(`${weight} 40px "${heading.family}"`)
      .then(() => !cancelled && fit());
    window.addEventListener('resize', fit);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', fit);
    };
  }, [fit, text, weight, spacing, scale, heading.family]);

  const lineStyle = {
    '--line-weight': weight,
    '--line-spacing': `${spacing}em`,
    '--line-scale': scale
  } as CSSProperties;

  return (
    <section ref={sectionRef} className="typeline" style={lineStyle}>
      <span ref={measureRef} className="typeline-measure" aria-hidden="true">
        {text}
      </span>
      <h2 data-reveal>
        <label htmlFor={inputId}>Type your own headline</label>
      </h2>

      <div ref={fieldRef} className="typeline-field" data-ui data-reveal>
        <input
          id={inputId}
          className="typeline-input"
          type="text"
          placeholder="Your headline"
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          maxLength={60}
        />
      </div>

      <div className="typeline-examples" data-reveal>
        <h3 id={`${inputId}-examples`}>Choose a headline to preview</h3>
        <ul aria-labelledby={`${inputId}-examples`}>
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                type="button"
                aria-controls={inputId}
                aria-pressed={text === example}
                onClick={() => setText(example)}
              >
                {example}
                {text === example ? <Check size={18} aria-hidden /> : <ArrowUpLeft size={18} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="typeline-answer ui-frame" data-ui data-reveal>
        <div className="type-toolbar">
          <strong>{heading.family}</strong>
          <button
            type="button"
            aria-label="Reset typography controls"
            disabled={weight === DEFAULTS.weight && spacing === DEFAULTS.spacing && scale === DEFAULTS.scale}
            onClick={() => {
              setWeight(DEFAULTS.weight);
              setSpacing(DEFAULTS.spacing);
              setScale(DEFAULTS.scale);
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Reset
          </button>
        </div>
        <div className="ui-row">
          <span id={`${inputId}-weight`}>Weight</span>
          <div className="type-weights" role="radiogroup" aria-labelledby={`${inputId}-weight`}>
            {WEIGHTS.map((w) => (
              <label key={w}>
                <input
                  type="radio"
                  name={`${inputId}-weight`}
                  checked={weight === w}
                  onChange={() => setWeight(w)}
                />
                <span style={{ fontWeight: w }}>{w}</span>
              </label>
            ))}
          </div>
        </div>
        <Slider
          label="Letter spacing"
          min={-0.1}
          max={0.1}
          step={0.005}
          value={spacing}
          display={`${Number(spacing.toFixed(3))} em`}
          onChange={setSpacing}
        />
        <Slider
          label="Size scale"
          min={0.6}
          max={1.2}
          step={0.01}
          value={scale}
          display={`${Math.round(scale * 100)}%`}
          onChange={setScale}
        />
      </div>
    </section>
  );
}
