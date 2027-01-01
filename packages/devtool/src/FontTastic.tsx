import React, { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import {
  detectProjectTypography,
  FontOverrideManager,
  GOOGLE_FONTS_CATALOG,
  CURATED_PAIRINGS,
  generateFontExport,
  ProjectTypographyState,
  FontCategory,
  FontItem,
  CustomFontItem,
  ChannelState,
  TypographyHistoryEntry,
  loadGoogleFont,
  getCustomFonts,
  subscribeCustomFonts,
  importFontFromFile,
  importFontFromUrl,
  removeCustomFont,
  inferFontFamilyFromFilename,
  inferFontInfoFromUrl,
  ScopeState,
  ScopeToggleAction,
  ClassTarget,
  elementTargetId,
  cssEscape,
  sameTypeStyle,
  variantCSS,
  TypeStyle
} from '@font-tastic/core';
import { VariantControls } from '@font-tastic/ui';
import { DEVTOOL_CSS } from './styles';
import { useScrubDrag } from './useScrubDrag';
import { ScopeOverlay } from './ScopeOverlay';
import {
  X,
  Search,
  Shuffle,
  RotateCcw,
  Undo2,
  Redo2,
  Check,
  Copy,
  Eye,
  EyeOff,
  SquareDashed,
  Trash2,
  Upload,
  Link,
  Plus,
  Crosshair,
  Hash
} from 'lucide-react';

export interface FontTasticProps {
  initialOpen?: boolean;
  position?: 'bottom-right' | 'bottom-left';
}

type TabId = 'browse' | 'targets' | 'pairings' | 'history' | 'detected' | 'export';
type ExportFormat = 'tailwind-v3' | 'tailwind-v4' | 'css-vars' | 'fontsource' | 'nextjs' | 'design-tokens';
type CategoryFilter = FontCategory | 'all' | 'custom';

const UI_STORAGE_KEY = 'font-tastic:ui';

const FALLBACK_COLORS: Record<string, string> = {
  heading: '#3b82f6',
  body: '#a855f7',
  mono: '#10b981'
};

const CHANNELS: { id: string; label: string }[] = [
  { id: 'heading', label: 'Headings' },
  { id: 'body', label: 'Body & UI' },
  { id: 'mono', label: 'Code' }
];

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: 'All',
  custom: 'Imported',
  'sans-serif': 'Sans',
  serif: 'Serif',
  display: 'Display',
  monospace: 'Mono',
  handwriting: 'Script'
};

const CATEGORY_ORDER: CategoryFilter[] = ['all', 'custom', 'sans-serif', 'serif', 'display', 'monospace', 'handwriting'];

// Tailwind, CSS and Next.js paths from Simple Icons (https://simpleicons.org).
const tailwindLogo = (
  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="#38bdf8">
    <path d="M12.001,4.8c-3.2,0-5.2,1.6-6,4.8c1.2-1.6,2.6-2.2,4.2-1.8c0.913,0.228,1.565,0.89,2.288,1.624 C13.666,10.618,15.027,12,18.001,12c3.2,0,5.2-1.6,6-4.8c-1.2,1.6-2.6,2.2-4.2,1.8c-0.913-0.228-1.565-0.89-2.288-1.624 C16.337,6.182,14.976,4.8,12.001,4.8z M6.001,12c-3.2,0-5.2,1.6-6,4.8c1.2-1.6,2.6-2.2,4.2-1.8c0.913,0.228,1.565,0.89,2.288,1.624 c1.177,1.194,2.538,2.576,5.512,2.576c3.2,0,5.2-1.6,6-4.8c-1.2,1.6-2.6,2.2-4.2,1.8c-0.913-0.228-1.565-0.89-2.288-1.624 C10.337,13.382,8.976,12,6.001,12z" />
  </svg>
);
const cssLogo = (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="#663399">
    <rect x="3" y="9" width="19" height="13" fill="white" />
    <path d="M0 0v20.16A3.84 3.84 0 0 0 3.84 24h16.32A3.84 3.84 0 0 0 24 20.16V3.84A3.84 3.84 0 0 0 20.16 0Zm14.256 13.08c1.56 0 2.28 1.08 2.304 2.64h-1.608c.024-.288-.048-.6-.144-.84-.096-.192-.288-.264-.552-.264-.456 0-.696.264-.696.84-.024.576.288.888.768 1.08.72.288 1.608.744 1.92 1.296q.432.648.432 1.656c0 1.608-.912 2.592-2.496 2.592-1.656 0-2.4-1.032-2.424-2.688h1.68c0 .792.264 1.176.792 1.176.264 0 .456-.072.552-.24.192-.312.24-1.176-.048-1.512-.312-.408-.912-.6-1.32-.816q-.828-.396-1.224-.936c-.24-.36-.36-.888-.36-1.536 0-1.44.936-2.472 2.424-2.448m5.4 0c1.584 0 2.304 1.08 2.328 2.64h-1.608c0-.288-.048-.6-.168-.84-.096-.192-.264-.264-.528-.264-.48 0-.72.264-.72.84s.288.888.792 1.08c.696.288 1.608.744 1.92 1.296.264.432.408.984.408 1.656.024 1.608-.888 2.592-2.472 2.592-1.68 0-2.424-1.056-2.448-2.688h1.68c0 .744.264 1.176.792 1.176.264 0 .456-.072.552-.24.216-.312.264-1.176-.048-1.512-.288-.408-.888-.6-1.32-.816-.552-.264-.96-.576-1.2-.936s-.36-.888-.36-1.536c-.024-1.44.912-2.472 2.4-2.448m-11.031.018c.711-.006 1.419.198 1.839.63.432.432.672 1.128.648 1.992H9.336c.024-.456-.096-.792-.432-.96-.312-.144-.768-.048-.888.24-.12.264-.192.576-.168.864v3.504c0 .744.264 1.128.768 1.128a.65.65 0 0 0 .552-.264c.168-.24.192-.552.168-.84h1.776c.096 1.632-.984 2.712-2.568 2.688-1.536 0-2.496-.864-2.472-2.472v-4.032c0-.816.24-1.44.696-1.848.432-.408 1.146-.624 1.857-.63" />
  </svg>
);

const nextLogo = (
  <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="white">
    <circle cx="12" cy="12" r="12" fill="black" />
    <path d="M18.665 21.978C16.758 23.255 14.465 24 12 24 5.377 24 0 18.623 0 12S5.377 0 12 0s12 5.377 12 12c0 3.583-1.574 6.801-4.067 9.001L9.219 7.2H7.2v9.596h1.615V9.251l9.85 12.727Zm-3.332-8.533 1.6 2.061V7.2h-1.6v6.245Z" />
  </svg>
);
const fontsourceLogo = (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="4" fill="#635bff" />
    <path fill="white" d="M8 8h16v5h-3v-3h-8v5h5v2h-5v5h1v2H8v-2h2v-5H8v-2h2v-5H8z" />
  </svg>
);
const figmaLogo = (
  <svg aria-hidden="true" width="12" height="16" viewBox="0 0 20 30">
    <path fill="#f24e1e" d="M10 0H5a5 5 0 0 0 0 10h5z" />
    <path fill="#ff7262" d="M10 0h5a5 5 0 0 1 0 10h-5z" />
    <path fill="#a259ff" d="M10 10H5a5 5 0 0 0 0 10h5z" />
    <circle fill="#1abcfe" cx="15" cy="15" r="5" />
    <path fill="#0acf83" d="M10 20H5a5 5 0 1 0 5 5z" />
  </svg>
);

const EXPORT_FORMATS: { id: ExportFormat; label: string; logo: React.ReactNode }[] = [
  { id: 'tailwind-v4', label: 'Tailwind v4', logo: tailwindLogo },
  { id: 'tailwind-v3', label: 'Tailwind v3', logo: tailwindLogo },
  { id: 'css-vars', label: 'CSS variables', logo: cssLogo },
  { id: 'nextjs', label: 'next/font', logo: nextLogo },
  { id: 'fontsource', label: 'Fontsource', logo: fontsourceLogo },
  { id: 'design-tokens', label: 'Design tokens', logo: figmaLogo }
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function genericFor(category?: FontCategory): string {
  if (category === 'serif') return 'serif';
  if (category === 'monospace') return 'monospace';
  return 'sans-serif';
}

function primaryFamily(stack?: string): string {
  if (!stack) return '';
  return (stack.split(',')[0] || '').trim().replace(/^['"]+|['"]+$/g, '');
}

/** Generic families resolve to another font on each system, so a variant file cannot carry them. */
function namedFamily(stack?: string): string {
  const family = primaryFamily(stack);
  return /^(ui-[a-z-]+|system-ui|-apple-system|blinkmacsystemfont|(sans-)?serif|monospace|cursive|fantasy|emoji|math)$/i.test(family)
    ? ''
    : family;
}

function parseSpacing(raw?: string): number {
  if (!raw || raw === 'normal') return 0;
  const parsed = parseFloat(raw);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function isCustomized(state?: ChannelState): boolean {
  if (!state) return false;
  return Boolean(Object.keys(variantCSS(state.format)).length || state.selectedFont || parseSpacing(state.letterSpacing) !== 0 || (state.fontSizeScale ?? 1) !== 1);
}

function sameChannelLook(a?: ChannelState, b?: ChannelState): boolean {
  return (
    sameTypeStyle(a?.format, b?.format) &&
    (a?.selectedFont || null) === (b?.selectedFont || null) &&
    parseSpacing(a?.letterSpacing) === parseSpacing(b?.letterSpacing) &&
    (a?.fontSizeScale ?? 1) === (b?.fontSizeScale ?? 1)
  );
}

// Same words as the controls
const FORMAT_LABELS: Partial<Record<keyof TypeStyle, string>> = {
  weight: 'weight',
  italic: 'italic',
  underline: 'underline',
  strike: 'strike',
  letterCase: 'case',
  stroke: 'stroke',
  letterSpacing: 'letters',
  wordSpacing: 'words',
  width: 'width',
  slant: 'slant',
  lineHeight: 'line height'
};

function describeTweaks(state?: ChannelState): string {
  const format: TypeStyle = state?.format ?? {};
  const parts = (Object.keys(FORMAT_LABELS) as (keyof TypeStyle)[])
    .filter((key) => format[key] !== undefined)
    .map((key) => FORMAT_LABELS[key]!);
  const scale = state?.fontSizeScale ?? 1;
  const spacing = parseSpacing(state?.letterSpacing);
  if (scale !== 1) parts.push(`${Math.round(scale * 100)}%`);
  if (spacing !== 0) parts.push(`${spacing > 0 ? '+' : ''}${spacing}px`);
  return parts.join(', ');
}

function formatSavedTime(timestamp: number): string {
  const diffMin = Math.floor((Date.now() - timestamp) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === new Date().toDateString()) return `Today, ${time}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

function readUiState(): { open?: boolean; tab?: TabId; channel?: string } {
  try {
    const raw = window.sessionStorage.getItem(UI_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function FontTasticLogo({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ flexShrink: 0 }}
      aria-hidden="true"
    >
      <rect x="6" y="6" width="108" height="108" rx="22" fill="#0F172A" stroke="#334155" strokeWidth="4" />
      <path
        d="M28 24H60V27.5C53.5 27.5 50 30.5 50 37.5V82.5C50 89.5 53.5 92.5 60 92.5V96H28V92.5C34.5 92.5 38 89.5 38 82.5V37.5C38 30.5 34.5 27.5 28 27.5V24Z"
        fill="#F8FAFC"
      />
      <rect x="44" y="39" width="48" height="11" rx="5.5" fill="#0B1324" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="2" />
      <rect x="46.5" y="41.5" width="31" height="6" rx="3" fill="#3B82F6" />
      <circle cx="77" cy="44.5" r="7.5" fill="#F8FAFC" stroke="#3B82F6" strokeWidth="3.5" />
      <rect x="44" y="58.5" width="48" height="11" rx="5.5" fill="#0B1324" stroke="#22D3EE" strokeOpacity="0.7" strokeWidth="2" />
      <rect x="46.5" y="61" width="19" height="6" rx="3" fill="#22D3EE" />
      <circle cx="65.5" cy="64" r="7.5" fill="#F8FAFC" stroke="#22D3EE" strokeWidth="3.5" />
    </svg>
  );
}

/**
 * Text set in a given family. The font file is only requested once the
 * element scrolls near the viewport, so opening the list does not fetch
 * the whole catalog at once.
 */
function Specimen({
  family,
  category,
  className,
  children
}: {
  family: string;
  category?: FontCategory;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      loadGoogleFont(family);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadGoogleFont(family);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [family]);

  return (
    <span ref={ref} className={className} style={{ fontFamily: `"${family}", ${genericFor(category)}` }}>
      {children}
    </span>
  );
}

/**
 * Number field whose label can be dragged sideways to scrub the value
 * (double-click the label to reset). Typing is free-form and commits
 * every time the text parses to a number.
 */
function ScrubField({
  label,
  unit,
  value,
  defaultValue,
  min,
  step,
  pixelsPerStep,
  onChange
}: {
  label: string;
  unit: string;
  value: number;
  defaultValue: number;
  min: number;
  step: number;
  pixelsPerStep: number;
  onChange: (next: number, group?: symbol) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const drag = useScrubDrag();

  const typing = useRef<symbol | undefined>(undefined);
  const commit = (next: number, group?: symbol) => {
    if (!Number.isFinite(next)) return;
    const rounded = Math.round(Math.max(next, min) / step) * step;
    onChange(Number(rounded.toFixed(2)), group);
  };

  return (
    <label className="ft-field">
      {drag.indicator}
      <span
        className="ft-field-label"
        title={`Drag to adjust ${label.toLowerCase()} · double-click to reset`}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.preventDefault();
          setDraft(null);
          typing.current = undefined;
          const group = Symbol();
          let pixels = 0;
          const minPixels = (min - value) * pixelsPerStep / step;
          drag.start(e, (dx) => {
            pixels = Math.max(minPixels, pixels + dx);
            commit(value + Math.round(pixels / pixelsPerStep) * step, group);
          });
        }}
        onDoubleClick={() => {
          setDraft(null);
          onChange(defaultValue);
        }}
      >
        {label}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        value={draft ?? String(value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') typing.current = undefined;
          if (e.key === 'Enter') e.currentTarget.blur();
          if ((e.metaKey || e.ctrlKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
            setDraft(null);
            typing.current = undefined;
          }
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          const parsed = parseFloat(e.target.value);
          if (!Number.isNaN(parsed)) {
            const inputType = (e.nativeEvent as InputEvent).inputType;
            commit(parsed, inputType ? (typing.current ??= Symbol()) : undefined);
          }
        }}
        onBlur={() => { setDraft(null); typing.current = undefined; }}
      />
      <span className="ft-field-unit">{unit}</span>
    </label>
  );
}

export function FontTastic({ initialOpen = false, position = 'bottom-right' }: FontTasticProps) {
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [activeTab, setActiveTab] = useState<TabId>('browse');
  const [activeChannelId, setActiveChannelId] = useState<string>('heading');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportFramework, setExportFramework] = useState<ExportFormat>('css-vars');
  const [confirmClear, setConfirmClear] = useState(false);
  const [isMac, setIsMac] = useState(false);

  // Custom Font Import state
  const [customFonts, setCustomFonts] = useState<CustomFontItem[]>([]);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<'file' | 'url'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importFamilyName, setImportFamilyName] = useState('');
  const [importFamilyTouched, setImportFamilyTouched] = useState(false);
  const [importCategory, setImportCategory] = useState<FontCategory>('sans-serif');
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [projectState, setProjectState] = useState<ProjectTypographyState | null>(null);
  const [channelStates, setChannelStates] = useState<Map<string, ChannelState>>(new Map());
  const [appliedStates, setAppliedStates] = useState<Map<string, ChannelState>>(new Map());
  const [hasPending, setHasPending] = useState(false);
  const [overridesEnabled, setOverridesEnabled] = useState(true);
  const [highlightGroups, setHighlightGroups] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<TypographyHistoryEntry[]>([]);
  const [justApplied, setJustApplied] = useState(false);

  // Element scope and class targets
  const [scope, setScope] = useState<ScopeState>({ mode: 'all', included: [], excluded: [] });
  const [classTargets, setClassTargets] = useState<ClassTarget[]>([]);
  const [isPicking, setIsPicking] = useState(false);
  const [pickNotice, setPickNotice] = useState<string | null>(null);
  const [focusSelector, setFocusSelector] = useState<string | null>(null);
  const [classInput, setClassInput] = useState('');
  const [classError, setClassError] = useState<string | null>(null);

  const managerRef = useRef<FontOverrideManager | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const openedByUser = useRef(false);

  const syncFromManager = (manager: FontOverrideManager) => {
    setChannelStates(manager.getAllStates());
    setAppliedStates(manager.getAppliedStates());
    setHasPending(manager.hasPendingChanges());
    setOverridesEnabled(manager.isOverridesEnabled());
    setHighlightGroups(manager.isHighlightGroupsEnabled());
    setHistoryEntries(manager.getHistory());
    setScope(manager.getScope());
    setClassTargets(manager.getClassTargets());
  };

  const openDrawer = () => {
    openedByUser.current = true;
    setIsOpen(true);
  };

  const closeDrawer = () => {
    setIsOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  // Initialize styles, detector, and manager
  useEffect(() => {
    // 1. Inject widget CSS styles
    const styleId = 'font-tastic-devtool-styles';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = DEVTOOL_CSS;

    // 1b. Restore where the user left the panel in this browser tab
    const ui = readUiState();
    if (typeof ui.open === 'boolean') setIsOpen(ui.open);
    if (ui.tab) setActiveTab(ui.tab);
    if (ui.channel) setActiveChannelId(ui.channel);
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || ''));

    // 1c. Hydrate and subscribe to custom fonts
    const initialCustom = getCustomFonts();
    setCustomFonts(initialCustom);
    const unsubscribeCustom = subscribeCustomFonts((updated) => {
      setCustomFonts(updated);
    });

    // 2. Detect project typography
    const detected = detectProjectTypography();
    setProjectState(detected);
    setExportFramework(
      detected.tailwindVersion === 'v4' ? 'tailwind-v4' : detected.isTailwindDetected ? 'tailwind-v3' : 'css-vars'
    );

    // 3. Initialize Override Manager
    const manager = new FontOverrideManager(detected.recommendedChannels);
    managerRef.current = manager;

    const unsubscribe = manager.subscribe(() => {
      syncFromManager(manager);
    });

    syncFromManager(manager);

    // 4. Keyboard shortcut: Ctrl+Shift+F or Cmd+Shift+F
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        openedByUser.current = true;
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    setMounted(true);

    return () => {
      unsubscribe();
      manager.dispose();
      unsubscribeCustom();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Remember panel state across reloads (per browser tab)
  useEffect(() => {
    if (!mounted) return;
    try {
      window.sessionStorage.setItem(
        UI_STORAGE_KEY,
        JSON.stringify({ open: isOpen, tab: activeTab, channel: activeChannelId })
      );
    } catch {
      // Ignore storage errors
    }
  }, [mounted, isOpen, activeTab, activeChannelId]);

  // Move focus into the panel when the user opens it
  useEffect(() => {
    if (isOpen && openedByUser.current) {
      drawerRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    setConfirmClear(false);
  }, [activeTab]);

  // Keep the active channel's current font in view when the list is (re)shown
  useEffect(() => {
    if (!isOpen || activeTab !== 'browse') return;
    const list = listRef.current;
    const scroller = list?.parentElement;
    const row = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!scroller) return;
    if (!row) {
      scroller.scrollTop = 0;
      return;
    }
    const rowBox = row.getBoundingClientRect();
    const box = scroller.getBoundingClientRect();
    if (rowBox.top < box.top || rowBox.bottom > box.bottom) {
      scroller.scrollTop += rowBox.top - box.top - (box.height - rowBox.height) / 2;
    }
  }, [isOpen, activeTab, activeChannelId, mounted]);

  const channelColor = (id: string) =>
    projectState?.recommendedChannels.find((c) => c.id === id)?.color ||
    managerRef.current?.getChannels().find((c) => c.id === id)?.color ||
    FALLBACK_COLORS[id] ||
    '#949494';

  const elementTargets = useMemo(() => scope.included.map(({ selector, label }) => ({
    id: elementTargetId(selector), label: label.replace(/^\S+ "(.*)"$/, '$1'), selector
  })), [scope.included]);
  const sharedChannels = [...CHANNELS, ...classTargets.map((t) => ({ id: t.id, label: `.${t.className}` }))];
  const allChannels = [...sharedChannels, ...elementTargets];
  const activeTarget = elementTargets.find(t => t.id === activeChannelId);

  const entryChannels = (entry: TypographyHistoryEntry) => [
    ...CHANNELS,
    ...Object.keys(entry.channels)
      .filter((id) => id.startsWith('class:'))
      .map((id) => ({ id, label: `.${id.slice('class:'.length)}` })),
    ...(entry.scope?.included ?? []).map(({ selector, label }) => ({ id: elementTargetId(selector), label }))
  ];

  // Open the newest pick without overriding a manual switch on every preview.
  const newestPick = elementTargets[elementTargets.length - 1]?.id;
  const previousPick = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!mounted) return;
    if (newestPick && previousPick.current !== newestPick &&
        (previousPick.current || !activeTarget)) {
      setActiveChannelId(newestPick);
    } else if (!channelStates.has(activeChannelId)) {
      setActiveChannelId(newestPick ?? 'heading');
    }
    previousPick.current = newestPick;
  }, [mounted, newestPick, activeTarget, channelStates, activeChannelId]);

  // An editor should never leave the page intercepting clicks.
  useEffect(() => {
    if (!isOpen || activeTab !== 'targets') setIsPicking(false);
  }, [isOpen, activeTab]);

  const handlePicked = useCallback((action: ScopeToggleAction, label: string) => {
    setPickNotice(
      action === 'blocked'
        ? `${label} is inside an ignored area. Click the ignored area to bring it back first.`
        : action === 'exclude'
        ? `Ignored ${label}`
        : action === 'include'
        ? `Selected ${label}`
        : `Unpicked ${label}`
    );
  }, []);

  const stopPicking = useCallback(() => setIsPicking(false), []);

  const handleAddClass = () => {
    if (!managerRef.current) return;
    try {
      const id = managerRef.current.addClassTarget(classInput);
      setClassInput('');
      setClassError(null);
      return id;
    } catch (err) {
      setClassError(err instanceof Error ? err.message : 'That class name could not be added.');
      return undefined;
    }
  };

  const classMatchCount = (className: string) => {
    try {
      return Array.from(document.querySelectorAll(`.${cssEscape(className)}`)).filter(
        (el) => !el.closest('.ft-root')
      ).length;
    } catch {
      return 0;
    }
  };

  const editChannelFonts = (id: string) => {
    setActiveChannelId(id);
    setActiveTab('browse');
  };

  const allFonts = useMemo(() => {
    const customNames = new Set(customFonts.map((cf) => cf.family.toLowerCase()));
    const combined: FontItem[] = [
      ...customFonts,
      ...GOOGLE_FONTS_CATALOG.filter((f) => !customNames.has(f.family.toLowerCase()))
    ];
    return combined;
  }, [customFonts]);

  const fontCategory = (family?: string | null) =>
    family ? allFonts.find((f) => f.family === family)?.category : undefined;

  // Combined & filtered fonts list (Custom fonts first, then Google Fonts catalog)
  const filteredFonts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allFonts.filter((f) => {
      const matchesSearch =
        !query ||
        f.family.toLowerCase().includes(query) ||
        f.category.includes(query) ||
        f.tags?.some((t) => t.toLowerCase().includes(query));

      if (selectedCategory === 'custom') {
        return matchesSearch && Boolean(f.isCustom);
      }
      const matchesCat = selectedCategory === 'all' || f.category === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [allFonts, searchQuery, selectedCategory]);

  // Handle file selection for custom font import
  const handleFileChosen = (file: File | null) => {
    setImportError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) {
      setImportError('That file is not a font. Choose a .woff2, .woff, .ttf or .otf file.');
      return;
    }
    setSelectedFile(file);
    const inferred = inferFontFamilyFromFilename(file.name);
    setImportFamilyName(inferred);
    setImportFamilyTouched(false);
  };

  // Handle URL input change for custom font import
  const handleUrlInputChange = (val: string) => {
    setImportUrl(val);
    setImportError(null);
    if (!importFamilyTouched || !importFamilyName.trim()) {
      const info = inferFontInfoFromUrl(val);
      if (info.inferredFamily) {
        setImportFamilyName(info.inferredFamily);
      }
    }
  };

  // Active channel config & state
  const currentChannelState = channelStates.get(activeChannelId);
  const currentAppliedState = appliedStates.get(activeChannelId);
  const activeChannelLabel = allChannels.find((c) => c.id === activeChannelId)?.label || 'channel';

  // A whole gesture on the variant controls is one undo step, like dragging Spacing or Size
  const variantEdit = useRef(Symbol());
  const startVariantEdit = () => {
    variantEdit.current = Symbol();
  };

  // Handle selecting a font for live preview
  const handleSelectFont = async (fontFamily: string) => {
    if (!managerRef.current) return;
    setJustApplied(false);
    await managerRef.current.applyFont(activeChannelId, fontFamily);
  };

  // Submit custom font import (file or URL)
  const handleImportSubmit = async () => {
    setImportError(null);
    if (importMode === 'file' && !selectedFile) {
      setImportError('Choose a font file first.');
      return;
    }
    if (importMode === 'url' && !importUrl.trim()) {
      setImportError('Paste a stylesheet URL or a direct link to a font file.');
      return;
    }

    setIsImporting(true);
    try {
      const options = { family: importFamilyName.trim() || undefined, category: importCategory };
      const imported =
        importMode === 'file' && selectedFile
          ? await importFontFromFile(selectedFile, options)
          : await importFontFromUrl(importUrl, options);

      // Immediately apply to active channel for live preview
      await handleSelectFont(imported.family);

      // Reset form and close import panel
      setSelectedFile(null);
      setImportUrl('');
      setImportFamilyName('');
      setImportFamilyTouched(false);
      setIsImportOpen(false);
      if (selectedCategory !== 'all' && selectedCategory !== 'custom' && selectedCategory !== imported.category) {
        setSelectedCategory('all');
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'The font could not be imported.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleRemoveCustomFont = (family: string) => {
    removeCustomFont(family);
    if (currentChannelState?.selectedFont?.toLowerCase() === family.toLowerCase()) {
      managerRef.current?.resetChannel(activeChannelId);
    }
  };

  // Handle applying a pairing for live preview
  const handleApplyPairing = async (headingFont: string, bodyFont: string) => {
    if (!managerRef.current) return;
    setJustApplied(false);
    await managerRef.current.applyPairing(headingFont, bodyFont);
  };

  // Commit / Apply the selected options
  const handleConfirmApply = () => {
    if (!managerRef.current) return;
    managerRef.current.applySelectedOptions();
    setJustApplied(true);
    setTimeout(() => setJustApplied(false), 2600);
  };

  // Discard / Cancel unapplied preview changes
  const handleCancelPreview = () => {
    if (!managerRef.current) return;
    managerRef.current.cancelPendingChanges();
    setJustApplied(false);
  };

  // Shuffle to a pairing other than the one currently showing
  const handleShuffle = () => {
    const heading = channelStates.get('heading')?.selectedFont;
    const body = channelStates.get('body')?.selectedFont;
    const others = CURATED_PAIRINGS.filter((p) => p.headingFont !== heading || p.bodyFont !== body);
    const pool = others.length > 0 ? others : CURATED_PAIRINGS;
    const randomPair = pool[Math.floor(Math.random() * pool.length)];
    if (randomPair) {
      handleApplyPairing(randomPair.headingFont, randomPair.bodyFont);
    }
  };

  // Copy code helper
  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  // Export snippets calculation
  const exportData = useMemo(() => {
    const channelVar = (id: string, fallback: string) =>
      projectState?.recommendedChannels.find((c) => c.id === id)?.targetVar || fallback;

    return generateFontExport({
      formats: { heading: channelStates.get('heading')?.format, body: channelStates.get('body')?.format, mono: channelStates.get('mono')?.format },
      headingFont: channelStates.get('heading')?.selectedFont || projectState?.computedFonts.heading || 'Space Grotesk',
      bodyFont: channelStates.get('body')?.selectedFont || projectState?.computedFonts.body || 'Inter',
      monoFont: channelStates.get('mono')?.selectedFont || projectState?.computedFonts.mono || 'JetBrains Mono',
      headingVar: channelVar('heading', '--font-heading'),
      bodyVar: channelVar('body', '--font-body'),
      monoVar: channelVar('mono', '--font-mono'),
      headingWeight: channelStates.get('heading')?.selectedWeight,
      bodyWeight: channelStates.get('body')?.selectedWeight
    });
  }, [channelStates, projectState]);

  // Custom targets have their own CSS outside the shared font variables.
  const targetExportCss = useMemo(() => {
    const targets = [
      ...classTargets.map(t => ({ id: t.id, selector: `.${cssEscape(t.className)}` })),
      ...elementTargets
    ];
    const rules = targets
      .map((t) => {
        const st = channelStates.get(t.id);
        if (!st || !isCustomized(st)) return '';
        const generic = genericFor(allFonts.find((f) => f.family === st.selectedFont)?.category);
        const extra = [
          st.selectedFont ? `  font-family: "${st.selectedFont}", ${generic};` : '',
          parseSpacing(st.letterSpacing) !== 0 ? `  letter-spacing: ${st.letterSpacing};` : '',
          ...Object.entries(variantCSS(st.format)).map(([property, value]) => `  ${property}: ${value};`),
          (st.fontSizeScale ?? 1) !== 1 ? `  font-size: ${st.fontSizeScale}em;` : ''
        ].filter(Boolean);
        return [`${t.selector} {`, ...extra, '}'].join('\n');
      })
      .filter(Boolean);
    if (rules.length === 0) return '';
    const families = targets
      .map((t) => channelStates.get(t.id))
      .filter((st) => st?.selectedFont)
      .map((st) => [st?.selectedFont, st?.format?.weight].filter(Boolean).join(' '));
    return [
      ...(families.length ? [`/* Load ${Array.from(new Set(families)).join(', ')} with the fonts above. */`] : []),
      ...rules
    ].join('\n');
  }, [classTargets, elementTargets, channelStates, allFonts]);

  const exportBlocks: { key: string; code: string }[] = useMemo(() => {
    let base: { key: string; code: string }[];
    switch (exportFramework) {
      case 'tailwind-v3':
        base = [{ key: 'tw3', code: exportData.tailwindV3Snippet }];
        break;
      case 'tailwind-v4':
        base = [{ key: 'tw4', code: exportData.tailwindV4Snippet }];
        break;
      case 'css-vars':
        base = [
          { key: 'html', code: exportData.htmlHeadSnippet },
          { key: 'css', code: exportData.cssVariablesSnippet }
        ];
        break;
      case 'fontsource':
        base = [
          { key: 'fs-cmd', code: exportData.fontsourceInstallCmd },
          { key: 'fs-imp', code: exportData.fontsourceImports }
        ];
        break;
      case 'design-tokens':
        // JSON for Tokens Studio / Figma; the target CSS below would not fit in it
        return [{ key: 'tokens', code: exportData.designTokensSnippet }];
      default:
        base = [{ key: 'next', code: exportData.nextConfigSnippet }];
        break;
    }
    // The snippets that are CSS already carry the format of each font
    if (exportData.variantCssSnippet && exportFramework !== 'tailwind-v4' && exportFramework !== 'css-vars') {
      base.push({ key: 'variant', code: `/* In your main CSS file */\n${exportData.variantCssSnippet}` });
    }
    return targetExportCss ? [...base, { key: 'targets', code: targetExportCss }] : base;
  }, [exportFramework, exportData, targetExportCss]);

  // Custom properties only: the detector also reports vendor properties such as -webkit-font-smoothing
  const detectedVariables = useMemo(
    () => (projectState?.cssVariables || []).filter((v) => v.name.startsWith('--') && !v.name.startsWith('--ft-')),
    [projectState]
  );

  // Count channels with an active override
  const activeOverrideCount = useMemo(() => {
    let count = 0;
    channelStates.forEach((st) => {
      if (isCustomized(st)) count++;
    });
    return count;
  }, [channelStates]);

  const numericLetterSpacing = parseSpacing(currentChannelState?.letterSpacing);
  const emptySelection = scope.mode === 'only' && scope.included.length === 0;
  const previewPaused = emptySelection && !classTargets.some((target) => target.id === activeChannelId);
  const scalePercent = Math.round((currentChannelState?.fontSizeScale ?? 1) * 100);
  const shortcutLabel = isMac ? '⌘ ⇧ F' : 'Ctrl Shift F';
  const sideClass = position === 'bottom-left' ? 'ft-left' : '';

  const travel = (direction: 'undo' | 'redo') => {
    setJustApplied(false);
    managerRef.current?.[direction]();
  };

  // Keyboard handling inside the panel
  const handleDrawerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const isTyping = target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA';

    const key = e.key.toLowerCase();
    // Text fields have their own undo. Sliders, checkboxes, colors and numbers do not.
    const ownUndo = target.tagName === 'TEXTAREA' || (target instanceof HTMLInputElement && ['text', 'url'].includes(target.type));
    if (!ownUndo && !target.isContentEditable && !e.altKey &&
        (e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) {
      e.preventDefault();
      e.stopPropagation();
      travel(key === 'y' || e.shiftKey ? 'redo' : 'undo');
      return;
    }

    if (e.key === 'Escape') {
      e.stopPropagation();
      if (target === searchRef.current && searchQuery) {
        setSearchQuery('');
      } else if (isImportOpen && activeTab === 'browse') {
        setIsImportOpen(false);
      } else {
        closeDrawer();
      }
      return;
    }

    if (e.key === '/' && !isTyping && activeTab === 'browse') {
      e.preventDefault();
      searchRef.current?.focus();
    }
  };

  // Arrow keys walk the font list and preview each font as they go
  const moveInList = (direction: 1 | -1, fromSearch = false) => {
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[data-ft-font]') || []);
    if (rows.length === 0) return;
    const current = rows.findIndex((row) => row === document.activeElement);
    const next = fromSearch ? rows[0] : rows[clamp(current + direction, 0, rows.length - 1)];
    if (!next) return;
    next.focus();
    const family = next.getAttribute('data-ft-font');
    if (family && family !== currentChannelState?.selectedFont) {
      handleSelectFont(family);
    }
  };

  if (!mounted) return null;

  const renderFooter = () => {
    if (hasPending) {
      return (
        <>
          <div className="ft-status ft-status-pending" role="status">
            <span className="ft-dot" style={{ background: 'currentColor' }} />
            <span>{previewPaused ? 'Unsaved changes' : 'Previewing, not saved yet'}</span>
          </div>
          <div className="ft-footer-actions">
            <button
              type="button"
              className="ft-btn"
              onClick={handleCancelPreview}
              title="Go back to the last applied fonts"
            >
              Discard
            </button>
            <button
              type="button"
              className="ft-btn ft-btn-primary"
              onClick={handleConfirmApply}
              title="Keep these fonts across reloads (saved in this browser)"
            >
              <Check size={14} />
              Apply
            </button>
          </div>
        </>
      );
    }

    if (justApplied) {
      return (
        <div className="ft-status ft-status-saved" role="status">
          <Check size={14} />
          <span>Applied. Saved in this browser.</span>
        </div>
      );
    }

    if (activeOverrideCount > 0) {
      return (
        <>
          <div className="ft-status" role="status">
            <span>
              {overridesEnabled
                ? `${activeOverrideCount} of ${allChannels.length} channels overridden`
                : 'Showing your original fonts'}
            </span>
          </div>
          <div className="ft-footer-actions">
            {!overridesEnabled && (
              <button type="button" className="ft-btn" onClick={() => managerRef.current?.setOverridesEnabled(true)}>
                Show overrides
              </button>
            )}
            <button
              type="button"
              className="ft-btn ft-btn-quiet"
              onClick={() => managerRef.current?.resetAll()}
              title="Remove every override and go back to the project's fonts"
            >
              <RotateCcw size={13} />
              Reset all
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        <div className="ft-status">
          <span>Using your project's fonts</span>
        </div>
        <span className="ft-kbd">{shortcutLabel}</span>
      </>
    );
  };

  return (
    <div className="ft-root">
      <ScopeOverlay
        manager={managerRef.current}
        scope={scope}
        picking={isPicking}
        showMarks={isOpen && activeTab === 'targets'}
        focusSelector={focusSelector}
        onStopPicking={stopPicking}
        onPicked={handlePicked}
      />

      {/* Floating trigger */}
      {!isOpen && (
        <button
          ref={triggerRef}
          type="button"
          className={`ft-trigger ${sideClass}`}
          onClick={openDrawer}
          title={`Open Font-Tastic (${shortcutLabel})`}
        >
          <FontTasticLogo size={22} />
          <span>Font-Tastic</span>
          {hasPending ? (
            <span className="ft-trigger-status" style={{ color: 'var(--ft-pending)' }}>
              <span className="ft-dot" style={{ background: 'currentColor' }} />
              Previewing
            </span>
          ) : activeOverrideCount > 0 ? (
            <span className="ft-trigger-status">
              {overridesEnabled ? `${activeOverrideCount} applied` : 'Paused'}
            </span>
          ) : (
            <span className="ft-kbd">{shortcutLabel}</span>
          )}
        </button>
      )}

      {/* Main panel */}
      {isOpen && (
        <div
          ref={drawerRef}
          className={`ft-drawer ${sideClass}`}
          role="dialog"
          aria-label="Font-Tastic typography devtool"
          tabIndex={-1}
          onKeyDown={handleDrawerKeyDown}
        >
          <div className="ft-header">
            <div className="ft-brand">
              <FontTasticLogo size={22} />
              <span>Font-Tastic</span>
              {projectState?.isTailwindDetected && (
                <span className="ft-brand-meta ft-hide-narrow">
                  Tailwind {projectState.tailwindVersion || ''}
                </span>
              )}
            </div>
            <div className="ft-header-actions">
              <button
                type="button"
                className="ft-btn ft-btn-quiet"
                aria-pressed={highlightGroups}
                onClick={() => managerRef.current?.setHighlightGroups(!highlightGroups)}
                title="Outline the text each channel controls on the page"
              >
                <SquareDashed size={14} />
                <span className="ft-hide-narrow">Outlines</span>
              </button>
              <button
                type="button"
                className="ft-btn ft-btn-quiet"
                aria-pressed={!overridesEnabled}
                disabled={activeOverrideCount === 0}
                onClick={() => managerRef.current?.setOverridesEnabled(!overridesEnabled)}
                title={
                  activeOverrideCount === 0
                    ? 'Pick a font first, then use this to compare with the original'
                    : overridesEnabled
                    ? 'Compare: show the page with its original fonts'
                    : 'Back to your overrides'
                }
              >
                {overridesEnabled ? <Eye size={14} /> : <EyeOff size={14} />}
                <span className="ft-hide-narrow">Original</span>
              </button>
              <button
                type="button"
                className="ft-btn ft-btn-quiet ft-btn-icon"
                onClick={closeDrawer}
                aria-label="Close Font-Tastic"
                title="Close (Esc)"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="ft-tabs" role="tablist" aria-label="Font-Tastic sections">
            {(
              [
                ['browse', 'Fonts'],
                ['targets', 'Targets'],
                ['pairings', 'Pairings'],
                ['history', 'Saved'],
                ['detected', 'Detected'],
                ['export', 'Export']
              ] as [TabId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                className="ft-tab"
                onClick={() => setActiveTab(id)}
              >
                {label}
                {id === 'targets' && scope.included.length + scope.excluded.length + classTargets.length > 0 && (
                  <span className="ft-tab-count">
                    {scope.included.length + scope.excluded.length + classTargets.length}
                  </span>
                )}
                {id === 'history' && historyEntries.length > 0 && (
                  <span className="ft-tab-count">{historyEntries.length}</span>
                )}
              </button>
            ))}
          </div>

          {((previewPaused && activeTab === 'browse') || (emptySelection && activeTab === 'pairings')) && (
              <div className="ft-notice ft-scope-warning" role="status">
                <span>No targets selected. Preview is paused.</span>
                <button
                  type="button"
                  className="ft-btn ft-btn-sm"
                  onClick={() => managerRef.current?.setScopeMode('all')}
                >
                  Use whole page
                </button>
              </div>
            )}

          {/* Tab 1: Fonts */}
          {activeTab === 'browse' && (
            <div className="ft-pane ft-pane-fonts" role="tabpanel" aria-label="Fonts">
              <div className="ft-pane-top">
                {elementTargets.length > 0 ? (
                  <div className="ft-picked-editor">
                    <label>
                      <span className="ft-channel-label">
                        <span className="ft-dot" style={{ background: channelColor(activeChannelId) }} />
                        {activeTarget ? 'Editing target' : 'Editing group'}
                      </span>
                      <select
                        aria-label="Editing target or group"
                        value={activeChannelId}
                        title={activeTarget?.selector}
                        onChange={(e) => setActiveChannelId(e.target.value)}
                      >
                        <optgroup label="Picked elements">
                          {elementTargets.map((target, index) => (
                            <option key={target.id} value={target.id}>{index + 1}. {target.label}</option>
                          ))}
                        </optgroup>
                        <optgroup label="Groups within selection">
                          {CHANNELS.map(group => <option key={group.id} value={group.id}>{group.label}</option>)}
                        </optgroup>
                        {classTargets.length > 0 && (
                          <optgroup label="Classes">
                            {classTargets.map(t => <option key={t.id} value={t.id}>.{t.className}</option>)}
                          </optgroup>
                        )}
                      </select>
                    </label>
                    <span className="ft-channel-font" title={currentChannelState?.selectedFont ?? undefined}>
                      {currentChannelState?.selectedFont ?? 'Inherited'}
                    </span>
                  </div>
                ) : (
                  <div className="ft-channels">
                    {sharedChannels.map((channel) => {
                      const font = channelStates.get(channel.id)?.selectedFont;
                      return (
                        <button
                          key={channel.id}
                          type="button"
                          className="ft-channel"
                          aria-pressed={activeChannelId === channel.id}
                          onClick={() => setActiveChannelId(channel.id)}
                          title={
                            projectState?.recommendedChannels.find((c) => c.id === channel.id)?.description ||
                            managerRef.current?.getChannels().find((c) => c.id === channel.id)?.description
                          }
                        >
                          <span className="ft-channel-label">
                            <span className="ft-dot" style={{ background: channelColor(channel.id) }} />
                            {channel.label}
                          </span>
                          {font ? (
                            <Specimen family={font} category={fontCategory(font)} className="ft-channel-font">
                              {font}
                            </Specimen>
                          ) : (
                            <span className="ft-channel-font ft-channel-font-default">Project default</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Fine-tuning for the active channel */}
                <div className="ft-row">
                  <ScrubField
                    label="Spacing"
                    unit="px"
                    value={numericLetterSpacing}
                    defaultValue={0}
                    min={-4}
                    step={0.5}
                    pixelsPerStep={6}
                    onChange={(next, group) =>
                      managerRef.current?.updateTypographyParams(activeChannelId, {
                        letterSpacing: `${next}px`,
                        format: currentChannelState?.format && Object.fromEntries(Object.entries(currentChannelState.format).filter(([key]) => key !== 'letterSpacing'))
                      }, group)
                    }
                  />
                  <ScrubField
                    label="Size"
                    unit="%"
                    value={scalePercent}
                    defaultValue={100}
                    min={60}
                    step={1}
                    pixelsPerStep={3}
                    onChange={(next, group) =>
                      managerRef.current?.updateTypographyParams(activeChannelId, {
                        fontSizeScale: Number((next / 100).toFixed(2))
                      }, group)
                    }
                  />
                  <button
                    type="button"
                    className="ft-btn ft-btn-quiet ft-btn-icon"
                    disabled={!isCustomized(currentChannelState)}
                    onClick={() => managerRef.current?.resetChannel(activeChannelId)}
                    aria-label={`Reset ${activeChannelLabel} to ${activeTarget ? 'inherited styles' : 'the project default'}`}
                    title={`Reset ${activeChannelLabel} to ${activeTarget ? 'inherited styles' : 'the project default'}`}
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>

                <details
                  className="ft-variant"
                  onPointerDownCapture={startVariantEdit}
                  onClickCapture={startVariantEdit}
                  onKeyDownCapture={(e) => {
                    if (!e.repeat) startVariantEdit();
                  }}
                >
                  <summary>Aa · Font variant</summary>
                  <VariantControls
                    key={activeChannelId}
                    value={currentChannelState?.format ?? {}}
                    font={
                      currentChannelState?.selectedFont ||
                      namedFamily(projectState?.computedFonts[activeChannelId as 'heading' | 'body' | 'mono'])
                    }
                    onChange={(format) =>
                      managerRef.current?.updateTypographyParams(
                        activeChannelId,
                        // Letters in the variant and Spacing above set the same property: the last one wins
                        format.letterSpacing === undefined ? { format } : { format, letterSpacing: undefined },
                        variantEdit.current
                      )
                    }
                    onImport={({ font, format }) => void managerRef.current?.applyFont(activeChannelId, font, { format })}
                  />
                  <p className="ft-caption" style={{ marginBottom: 8 }}>Width and slant only change fonts that include them.</p>
                </details>

                {/* Search + import */}
                <div className="ft-row">
                  <div className="ft-search">
                    <Search size={14} />
                    <input
                      ref={searchRef}
                      type="text"
                      className="ft-input"
                      placeholder="Search fonts"
                      aria-label="Search fonts"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown' || e.key === 'Enter') {
                          e.preventDefault();
                          moveInList(1, true);
                        }
                      }}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="ft-search-clear"
                        aria-label="Clear search"
                        onClick={() => {
                          setSearchQuery('');
                          searchRef.current?.focus();
                        }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className="ft-btn"
                    aria-expanded={isImportOpen}
                    onClick={() => {
                      setIsImportOpen((prev) => !prev);
                      setImportError(null);
                    }}
                    title="Use your own font file or a font URL"
                  >
                    <Plus size={14} />
                    Import
                  </button>
                </div>

                {/* Category filter */}
                <div className="ft-chips" role="group" aria-label="Filter by category">
                  {CATEGORY_ORDER.map((cat) => {
                    if (cat === 'custom' && customFonts.length === 0) return null;
                    return (
                      <button
                        key={cat}
                        type="button"
                        className="ft-chip"
                        aria-pressed={selectedCategory === cat}
                        onClick={() => setSelectedCategory(cat)}
                      >
                        {CATEGORY_LABELS[cat]}
                        {cat === 'custom' ? ` ${customFonts.length}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ft-scroll">
                {/* Custom font import (file or URL) */}
                {isImportOpen && (
                  <div className="ft-import">
                    <div className="ft-pane-head">
                      <div className="ft-segments" role="group" aria-label="Import source">
                        <button
                          type="button"
                          className="ft-segment"
                          aria-pressed={importMode === 'file'}
                          onClick={() => {
                            setImportMode('file');
                            setImportError(null);
                          }}
                        >
                          <Upload size={13} />
                          File
                        </button>
                        <button
                          type="button"
                          className="ft-segment"
                          aria-pressed={importMode === 'url'}
                          onClick={() => {
                            setImportMode('url');
                            setImportError(null);
                          }}
                        >
                          <Link size={13} />
                          URL
                        </button>
                      </div>
                      <button
                        type="button"
                        className="ft-btn ft-btn-quiet ft-btn-icon ft-btn-sm"
                        onClick={() => setIsImportOpen(false)}
                        aria-label="Close import"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    {importMode === 'file' ? (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".woff2,.woff,.ttf,.otf"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            handleFileChosen(file);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          className={`ft-dropzone ${isDraggingFile ? 'ft-dropzone-active' : ''}`}
                          onClick={() => fileInputRef.current?.click()}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingFile(true);
                          }}
                          onDragLeave={() => setIsDraggingFile(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setIsDraggingFile(false);
                            const file = e.dataTransfer.files?.[0] || null;
                            handleFileChosen(file);
                          }}
                        >
                          {selectedFile ? (
                            <>
                              <span style={{ fontWeight: 500 }}>{selectedFile.name}</span>
                              <span className="ft-caption ft-num">
                                {(selectedFile.size / 1024).toFixed(1)} KB · choose another
                              </span>
                            </>
                          ) : (
                            <>
                              <span style={{ fontWeight: 500 }}>Drop a font file, or browse</span>
                              <span className="ft-caption">.woff2, .woff, .ttf or .otf</span>
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <label className="ft-label">
                        Stylesheet or font file URL
                        <input
                          type="url"
                          className="ft-input"
                          placeholder="https://api.fontshare.com/v2/css?f[]=satoshi@400,700"
                          value={importUrl}
                          onChange={(e) => handleUrlInputChange(e.target.value)}
                        />
                      </label>
                    )}

                    <div className="ft-import-grid">
                      <label className="ft-label">
                        Family name
                        <input
                          type="text"
                          className="ft-input"
                          placeholder="Satoshi"
                          value={importFamilyName}
                          onChange={(e) => {
                            setImportFamilyName(e.target.value);
                            setImportFamilyTouched(true);
                          }}
                        />
                      </label>
                      <label className="ft-label">
                        Category
                        <select
                          className="ft-select"
                          value={importCategory}
                          onChange={(e) => setImportCategory(e.target.value as FontCategory)}
                        >
                          <option value="sans-serif">Sans-serif</option>
                          <option value="serif">Serif</option>
                          <option value="display">Display</option>
                          <option value="monospace">Monospace</option>
                          <option value="handwriting">Handwriting</option>
                        </select>
                      </label>
                    </div>

                    {importError && (
                      <div className="ft-error" role="alert">
                        {importError}
                      </div>
                    )}

                    <button
                      type="button"
                      className="ft-btn ft-btn-primary"
                      disabled={isImporting}
                      onClick={handleImportSubmit}
                    >
                      {isImporting ? 'Importing…' : `Import and preview on ${activeChannelLabel}`}
                    </button>
                  </div>
                )}

                <div className="ft-list-head">
                  <span className="ft-caption ft-num">
                    {filteredFonts.length} {filteredFonts.length === 1 ? 'font' : 'fonts'} for {activeTarget ? 'this target' : activeChannelLabel}
                  </span>
                  {filteredFonts.length > 1 && <span className="ft-kbd ft-hide-narrow">↑ ↓ to preview</span>}
                </div>

                {filteredFonts.length === 0 ? (
                  <div className="ft-empty">
                    <span>
                      No fonts match
                      {searchQuery.trim() ? ` “${searchQuery.trim()}”` : ''}
                      {selectedCategory !== 'all' ? ` in ${CATEGORY_LABELS[selectedCategory]}` : ''}.
                    </span>
                    <button
                      type="button"
                      className="ft-btn"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('all');
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                ) : (
                  <div
                    ref={listRef}
                    className="ft-list"
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        moveInList(e.key === 'ArrowDown' ? 1 : -1);
                      }
                    }}
                  >
                    {filteredFonts.map((font) => {
                      const isSelected = currentChannelState?.selectedFont === font.family;
                      const isApplied = currentAppliedState?.selectedFont === font.family;

                      return (
                        <div key={font.family} className={`ft-item ${isSelected ? 'ft-item-selected' : ''}`}>
                          <button
                            type="button"
                            className="ft-font-row"
                            data-ft-font={font.family}
                            aria-pressed={isSelected}
                            onClick={() => handleSelectFont(font.family)}
                            title={font.tags?.length ? font.tags.join(' · ') : undefined}
                          >
                            <Specimen family={font.family} category={font.category} className="ft-font-name">
                              {font.family}
                            </Specimen>
                            <span className="ft-font-meta">
                              {isSelected && !isApplied ? (
                                <span className="ft-pill ft-pill-preview">Preview</span>
                              ) : isApplied ? (
                                <span className="ft-pill ft-pill-applied">Applied</span>
                              ) : (
                                <span>
                                  {font.isCustom ? 'Imported · ' : ''}
                                  {CATEGORY_LABELS[font.category]}
                                </span>
                              )}
                            </span>
                          </button>
                          {font.isCustom && (
                            <button
                              type="button"
                              className="ft-btn ft-btn-quiet ft-btn-icon ft-btn-sm ft-item-action"
                              aria-label={`Remove imported font ${font.family}`}
                              title={`Remove imported font ${font.family}`}
                              onClick={() => handleRemoveCustomFont(font.family)}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Targets (where fonts apply + class targets) */}
          {activeTab === 'targets' && (
            <div className="ft-pane" role="tabpanel" aria-label="Targets">
              <div className="ft-scroll ft-scroll-pad">
                <div className="ft-section-title">Where fonts apply</div>
                <div className="ft-segments ft-target-modes" role="group" aria-label="Where fonts apply">
                  <button
                    type="button"
                    className="ft-segment"
                    aria-pressed={scope.mode === 'all'}
                    onClick={() => managerRef.current?.setScopeMode('all')}
                  >
                    Whole page
                  </button>
                  <button
                    type="button"
                    className="ft-segment"
                    aria-pressed={scope.mode === 'only'}
                    onClick={() => managerRef.current?.setScopeMode('only')}
                  >
                    Only selected
                  </button>
                </div>
                <p className="ft-caption" style={{ margin: '8px 0' }}>
                  {scope.mode === 'all'
                    ? 'Every matching element changes. Pick elements to ignore them.'
                    : 'Each pick has its own font, size and spacing. Choose Edit to adjust it and its contents.'}
                </p>

                <div className="ft-target-actions">
                  <button
                    type="button"
                    className="ft-btn"
                    aria-pressed={isPicking}
                    onClick={() => {
                      setPickNotice(null);
                      setIsPicking((prev) => !prev);
                    }}
                    title="Click elements on the page to select or ignore them (Esc to stop)"
                  >
                    <Crosshair size={14} />
                    {isPicking ? 'Stop picking' : scope.mode === 'all' ? 'Pick elements to ignore' : 'Pick elements'}
                  </button>
                  <button
                    type="button"
                    className="ft-btn ft-btn-quiet"
                    disabled={scope.mode === 'all' && scope.excluded.length === 0}
                    onClick={() => managerRef.current?.selectAll()}
                    title="Fonts apply to the whole page again"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    className="ft-btn ft-btn-quiet"
                    disabled={scope.mode === 'only' && scope.included.length === 0 && scope.excluded.length === 0}
                    onClick={() => managerRef.current?.deselectAll()}
                    title="Fonts apply nowhere until you pick elements"
                  >
                    Deselect all
                  </button>
                </div>

                {isPicking && (
                  <div className="ft-notice" role="status" style={{ marginTop: 8 }}>
                    {pickNotice ||
                      (scope.mode === 'all'
                        ? 'Click anything on the page to ignore it. Click it again to bring it back. Esc stops.'
                        : 'Click anything on the page to select it. Click inside a selection to ignore that part. Esc stops.')}
                  </div>
                )}

                {scope.mode === 'only' && scope.included.length === 0 && !isPicking && (
                  <div className="ft-notice" style={{ marginTop: 8 }}>
                    Nothing is selected, so the page keeps its own fonts.
                  </div>
                )}

                {(scope.mode === 'only' ? [...scope.included, ...scope.excluded] : scope.excluded).length > 0 && (
                  <div className="ft-list" style={{ marginTop: 6 }}>
                    {[
                      ...(scope.mode === 'only' ? scope.included.map((e) => ({ ...e, kind: 'selected' as const })) : []),
                      ...scope.excluded.map((e) => ({ ...e, kind: 'ignored' as const }))
                    ].map((entry) => (
                      <div
                        key={`${entry.kind}:${entry.selector}`}
                        className="ft-item"
                        onMouseEnter={() => setFocusSelector(entry.selector)}
                        onMouseLeave={() => setFocusSelector(null)}
                      >
                        <div className="ft-target-row">
                          <span
                            className="ft-dot"
                            style={{ background: entry.kind === 'selected' ? 'var(--ft-positive)' : 'var(--ft-negative)' }}
                          />
                          <span className="ft-target-name">{entry.label}</span>
                          <span className="ft-target-sub" title={entry.selector}>
                            {entry.selector}
                          </span>
                          <span className="ft-target-side">
                            {entry.kind === 'selected' ? (
                              <button
                                type="button"
                                className="ft-btn ft-btn-sm"
                                onClick={() => editChannelFonts(elementTargetId(entry.selector))}
                                aria-label={`Edit ${entry.label}`}
                              >
                                Edit
                              </button>
                            ) : <span className="ft-pill ft-pill-ignored">Ignored</span>}
                            <button
                              type="button"
                              className="ft-btn ft-btn-quiet ft-btn-sm ft-btn-icon"
                              aria-label={`Remove ${entry.label}`}
                              title="Remove"
                              onClick={() => {
                                managerRef.current?.removeScopedElement(entry.selector);
                                setFocusSelector(null);
                              }}
                            >
                              <X size={13} />
                            </button>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="ft-section-title">Fonts by class</div>
                <p className="ft-caption" style={{ marginBottom: 8 }}>
                  Give any CSS class its own font. It applies to the class and everything inside it, on top of the
                  groups above.
                </p>
                <form
                  className="ft-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddClass();
                  }}
                >
                  <div className="ft-search">
                    <Hash size={14} />
                    <input
                      type="text"
                      className="ft-input"
                      placeholder=".card-title"
                      aria-label="Class name"
                      spellCheck={false}
                      autoCapitalize="off"
                      value={classInput}
                      onChange={(e) => {
                        setClassInput(e.target.value);
                        setClassError(null);
                      }}
                    />
                  </div>
                  <button type="submit" className="ft-btn" disabled={!classInput.trim()}>
                    <Plus size={14} />
                    Add
                  </button>
                </form>
                {classError && (
                  <div className="ft-error" role="alert" style={{ marginTop: 6 }}>
                    {classError}
                  </div>
                )}

                {classTargets.length > 0 && (
                  <div className="ft-list" style={{ marginTop: 6 }}>
                    {classTargets.map((target) => {
                      const font = channelStates.get(target.id)?.selectedFont;
                      const matches = classMatchCount(target.className);
                      return (
                        <div key={target.id} className="ft-item">
                          <div className="ft-target-row">
                            <span className="ft-dot" style={{ background: channelColor(target.id) }} />
                            <span className="ft-target-name ft-mono">.{target.className}</span>
                            <span className="ft-target-sub">
                              {matches === 0 ? 'Not on this page' : `${matches} on this page`}
                              {' · '}
                              {font || 'No font yet'}
                            </span>
                            <span className="ft-target-side">
                              <button
                                type="button"
                                className="ft-btn ft-btn-sm"
                                onClick={() => editChannelFonts(target.id)}
                              >
                                {font ? 'Change font' : 'Choose font'}
                              </button>
                              <button
                                type="button"
                                className="ft-btn ft-btn-quiet ft-btn-sm ft-btn-icon"
                                aria-label={`Remove .${target.className}`}
                                title="Remove this class"
                                onClick={() => managerRef.current?.removeClassTarget(target.id)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Pairings */}
          {activeTab === 'pairings' && (
            <div className="ft-pane" role="tabpanel" aria-label="Pairings">
              <div className="ft-pane-top">
                <div className="ft-pane-head">
                  <span className="ft-caption ft-num">
                    {CURATED_PAIRINGS.length} heading and body pairings
                  </span>
                  <button type="button" className="ft-btn" onClick={handleShuffle}>
                    <Shuffle size={13} />
                    Shuffle
                  </button>
                </div>
              </div>

              <div className="ft-scroll">
                <div className="ft-list">
                  {CURATED_PAIRINGS.map((pairing) => {
                    const isActive =
                      channelStates.get('heading')?.selectedFont === pairing.headingFont &&
                      channelStates.get('body')?.selectedFont === pairing.bodyFont;
                    const isPairingApplied =
                      appliedStates.get('heading')?.selectedFont === pairing.headingFont &&
                      appliedStates.get('body')?.selectedFont === pairing.bodyFont;

                    return (
                      <div key={pairing.id} className={`ft-item ${isActive ? 'ft-item-selected' : ''}`}>
                        <button
                          type="button"
                          className="ft-pairing-row"
                          aria-pressed={isActive}
                          onClick={() => handleApplyPairing(pairing.headingFont, pairing.bodyFont)}
                        >
                          <span className="ft-pairing-top">
                            <Specimen
                              family={pairing.headingFont}
                              category={fontCategory(pairing.headingFont)}
                              className="ft-pairing-heading"
                            >
                              {pairing.headingFont}
                            </Specimen>
                            {isActive && !isPairingApplied ? (
                              <span className="ft-pill ft-pill-preview">Preview</span>
                            ) : isPairingApplied ? (
                              <span className="ft-pill ft-pill-applied">Applied</span>
                            ) : null}
                          </span>
                          <Specimen
                            family={pairing.bodyFont}
                            category={fontCategory(pairing.bodyFont)}
                            className="ft-pairing-body"
                          >
                            {pairing.bodyFont}. {pairing.description}
                          </Specimen>
                          <span className="ft-pairing-meta">
                            {pairing.name} · {pairing.tags.join(', ')}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Saved (applied history) */}
          {activeTab === 'history' && (
            <div className="ft-pane" role="tabpanel" aria-label="Saved">
              {historyEntries.length === 0 ? (
                <div className="ft-scroll ft-scroll-pad">
                  <div className="ft-empty">
                    <span>
                      Nothing saved yet. Every time you press Apply, that set of fonts is kept here so you can
                      come back to it.
                    </span>
                    <button type="button" className="ft-btn" onClick={() => setActiveTab('browse')}>
                      Browse fonts
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="ft-pane-top">
                    <div className="ft-pane-head">
                      <span className="ft-caption ft-num">
                        {historyEntries.length} applied {historyEntries.length === 1 ? 'set' : 'sets'}, kept in this
                        browser
                      </span>
                      <button
                        type="button"
                        className="ft-btn ft-btn-quiet ft-btn-sm"
                        onClick={() => {
                          if (confirmClear) {
                            managerRef.current?.clearHistory();
                            setConfirmClear(false);
                          } else {
                            setConfirmClear(true);
                          }
                        }}
                        onBlur={() => setConfirmClear(false)}
                        style={confirmClear ? { color: 'var(--ft-negative)' } : undefined}
                      >
                        <Trash2 size={13} />
                        {confirmClear ? `Delete all ${historyEntries.length}?` : 'Clear'}
                      </button>
                    </div>
                  </div>
                  <div className="ft-scroll">
                    <div className="ft-list">
                      {historyEntries.map((entry) => {
                        const isCurrent =
                          !hasPending &&
                          [...allChannels, ...entryChannels(entry)].every((c) =>
                            sameChannelLook(entry.channels[c.id], appliedStates.get(c.id))
                          );

                        return (
                          <div key={entry.id} className="ft-item">
                            <button
                              type="button"
                              className="ft-saved-row"
                              onClick={() => managerRef.current?.restoreHistoryEntry(entry.id)}
                              disabled={isCurrent}
                              style={isCurrent ? { opacity: 1 } : undefined}
                            >
                              <span className="ft-saved-top">
                                <span className="ft-num">{formatSavedTime(entry.timestamp)}</span>
                                {isCurrent ? (
                                  <span className="ft-pill ft-pill-applied">Current</span>
                                ) : (
                                  <span className="ft-saved-restore">Restore</span>
                                )}
                              </span>
                              <span className="ft-saved-fonts">
                                {entryChannels(entry).map((c) => {
                                  const st = entry.channels[c.id];
                                  const tweaks = describeTweaks(st);
                                  return (
                                    <span
                                      key={c.id}
                                      className={`ft-saved-font ${st?.selectedFont ? '' : 'ft-saved-font-default'}`}
                                      title={c.label}
                                    >
                                      <span className="ft-dot" style={{ background: channelColor(c.id) }} />
                                      <span className="ft-sr-only">{c.label}: </span>
                                      {st?.selectedFont || 'Default'}
                                      {tweaks && <span className="ft-caption ft-num">{tweaks}</span>}
                                    </span>
                                  );
                                })}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 4: Detected project setup */}
          {activeTab === 'detected' && (
            <div className="ft-pane" role="tabpanel" aria-label="Detected">
              <div className="ft-scroll ft-scroll-pad">
                <div className="ft-section-title">What your page uses now</div>
                <div className="ft-kv">
                  <span className="ft-kv-key">Tailwind</span>
                  <span className="ft-kv-value">
                    {projectState?.isTailwindDetected
                      ? `Detected${projectState.tailwindVersion ? `, ${projectState.tailwindVersion}` : ''}`
                      : 'Not detected'}
                  </span>
                </div>
                {CHANNELS.map((c) => {
                  const config = projectState?.recommendedChannels.find((ch) => ch.id === c.id);
                  const stack = projectState?.computedFonts[c.id as 'heading' | 'body' | 'mono'];
                  return (
                    <div key={c.id} className="ft-kv">
                      <span className="ft-kv-key">
                        <span className="ft-dot" style={{ background: channelColor(c.id) }} />
                        {c.label}
                      </span>
                      <span className="ft-kv-value">{primaryFamily(stack) || 'Unknown'}</span>
                      {config && (
                        <span className="ft-kv-sub" title="Elements this channel changes">
                          {config.customSelector || config.defaultSelector}
                        </span>
                      )}
                    </div>
                  );
                })}

                <div className="ft-section-title">Font CSS variables on :root</div>
                {detectedVariables.length > 0 ? (
                  detectedVariables.map((v) => (
                    <div key={v.name} className="ft-kv">
                      <span className="ft-kv-key ft-mono">{v.name}</span>
                      <span className="ft-kv-value ft-mono">{v.value}</span>
                    </div>
                  ))
                ) : (
                  <div className="ft-caption">
                    None found. Font-Tastic overrides the elements directly instead, so everything still works.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 5: Export code */}
          {activeTab === 'export' && (
            <div className="ft-pane" role="tabpanel" aria-label="Export">
              <div className="ft-pane-top">
                <div className="ft-chips" role="group" aria-label="Export format">
                  {EXPORT_FORMATS.map((format) => (
                    <button
                      key={format.id}
                      type="button"
                      className="ft-chip ft-export-format"
                      aria-pressed={exportFramework === format.id}
                      onClick={() => setExportFramework(format.id)}
                    >
                      {format.label}
                      {format.logo}
                    </button>
                  ))}
                </div>
                <span className="ft-caption">
                  {activeOverrideCount === 0
                    ? 'No overrides yet, so this is your current setup. Pick fonts and the code updates.'
                    : hasPending
                    ? 'Includes the fonts you are previewing.'
                    : 'Paste this into your project to make the applied fonts permanent.'}
                </span>
              </div>
              <div className="ft-scroll">
                {exportBlocks.map((block, index) => (
                  <div key={block.key} className="ft-code" style={index === 0 ? { marginTop: 0 } : undefined}>
                    <button
                      type="button"
                      className="ft-btn ft-btn-sm ft-code-copy"
                      onClick={() => handleCopy(block.key, block.code)}
                    >
                      {copiedKey === block.key ? <Check size={13} /> : <Copy size={13} />}
                      {copiedKey === block.key ? 'Copied' : 'Copy'}
                    </button>
                    <pre>{block.code}</pre>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="ft-footer">
            <div className="ft-edit-actions" role="group" aria-label="Edit history">
              <button
                type="button"
                className="ft-btn ft-btn-quiet ft-btn-icon ft-btn-sm"
                aria-label="Undo"
                title={isMac ? 'Undo (⌘Z)' : 'Undo (Ctrl+Z)'}
                disabled={!managerRef.current?.canUndo}
                onClick={() => travel('undo')}
              >
                <Undo2 size={15} />
              </button>
              <button
                type="button"
                className="ft-btn ft-btn-quiet ft-btn-icon ft-btn-sm"
                aria-label="Redo"
                title={isMac ? 'Redo (⌘⇧Z)' : 'Redo (Ctrl+Shift+Z)'}
                disabled={!managerRef.current?.canRedo}
                onClick={() => travel('redo')}
              >
                <Redo2 size={15} />
              </button>
            </div>
            {renderFooter()}
          </div>
        </div>
      )}
    </div>
  );
}
