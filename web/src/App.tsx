import { useEffect, useState } from 'react';
import { FontTastic } from '@font-tastic/devtool';
import { Changelog } from './Changelog';
import { Docs } from './Docs';
import { Footer } from './Footer';
import { Hero } from './Hero';
import { TypeLine } from './TypeLine';
import {
  BODY_FONTS,
  HEADING_FONTS,
  applySiteFonts,
  findFont,
  loadSiteFont,
  preloadSiteFonts,
  readAppliedFonts,
  saveAppliedFonts
} from './fonts';
import { ProjectLinks } from './ProjectLinks';

const triggerDevtool = () => {
  window.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'F',
      ctrlKey: true,
      shiftKey: true,
      bubbles: true
    })
  );
};

export function App() {
  const [releasesOpen, setReleasesOpen] = useState(() => window.location.hash === '#changelog');
  const openReleases = () => setReleasesOpen(true);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#changelog') setReleasesOpen(true);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Like the devtool: picks are a live preview until they are applied, and applied fonts are remembered.
  const [applied, setApplied] = useState(readAppliedFonts);
  const [headingFamily, setHeadingFamily] = useState(applied.heading);
  const [bodyFamily, setBodyFamily] = useState(applied.body);
  const pending = headingFamily !== applied.heading || bodyFamily !== applied.body;

  const applyFonts = () => {
    const next = { heading: headingFamily, body: bodyFamily };
    setApplied(next);
    saveAppliedFonts(next);
  };

  const cancelFonts = () => {
    setHeadingFamily(applied.heading);
    setBodyFamily(applied.body);
  };

  const heading = findFont(HEADING_FONTS, headingFamily);
  const body = findFont(BODY_FONTS, bodyFamily);

  // Load every face the hero offers so each row can show its own letters.
  useEffect(() => {
    preloadSiteFonts();
  }, []);

  // The picked faces re-set the whole page through the CSS variables the devtool detects.
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadSiteFont(heading.family), loadSiteFont(body.family)]).then(() => {
      if (!cancelled) applySiteFonts(heading, body);
    });
    return () => {
      cancelled = true;
    };
  }, [heading, body]);

  // Section entrances. Content is only hidden once this script is running.
  useEffect(() => {
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!('IntersectionObserver' in window) || items.length === 0) return;
    const counters = new Map<Element, number>();
    for (const item of items) {
      const group = item.closest('section, footer') ?? document.body;
      const index = counters.get(group) ?? 0;
      counters.set(group, index + 1);
      item.style.setProperty('--reveal-i', String(index % 6));
    }
    document.documentElement.classList.add('reveal-on');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    items.forEach((item) => observer.observe(item));
    return () => {
      observer.disconnect();
      document.documentElement.classList.remove('reveal-on');
    };
  }, []);

  return (
    <div id="top" className="site">
      <header className="bar">
        <a href="#top" className="bar-mark">
          <img src="/logo-header.svg" alt="" width={32} height={32} />
          <span>Font-Tastic</span>
        </a>
        <nav className="bar-links" aria-label="Main">
          <a href="#docs">Docs</a>
          <a href="#changelog" onClick={openReleases}>What's new</a>
          <ProjectLinks />
          <a href="#docs" className="btn btn--accent">
            Get started
          </a>
        </nav>
      </header>

      <main>
        <Hero
          heading={heading}
          body={body}
          onHeading={setHeadingFamily}
          onBody={setBodyFamily}
          applied={applied}
          pending={pending}
          onApply={applyFonts}
          onCancel={cancelFonts}
          onOpenDevtool={triggerDevtool}
        />
        <TypeLine heading={heading} />
        <Docs heading={heading} body={body} />
        <Changelog expanded={releasesOpen} onToggle={() => setReleasesOpen(open => !open)} />
      </main>

      <Footer onOpenDevtool={triggerDevtool} onOpenReleases={openReleases} />

      {/* The product itself, running on its own site. */}
      <FontTastic initialOpen={false} position="bottom-right" />
    </div>
  );
}
