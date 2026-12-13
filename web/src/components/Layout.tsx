import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { UI_LANGUAGES, useI18n } from '../i18n';
import { useApp } from '../lib/app-context';
import { Icon } from './Icon';
import { SearchBox } from './SearchBox';

export function Layout({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const { config } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const showHeaderSearch = location.pathname !== '/' && location.pathname !== '/search';
  const initials = config.appName
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();

  return (
    <>
      <a href="#main" className="skip-link">
        {t('nav.skip')}
      </a>
      <header className="header">
        <div className="header-inner">
          <Link to="/" className="brand">
            {/* Platzhalter-Logo: durch Doka-Logo ersetzen (web/public/), siehe theme.css */}
            <span className="brand-logo" aria-hidden>
              {initials}
            </span>
            <span className="brand-name">{config.appName}</span>
          </Link>
          {showHeaderSearch && (
            <div className="header-search">
              <SearchBox
                value={q}
                onChange={setQ}
                onSubmit={() => {
                  navigate(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
                  setQ('');
                }}
              />
            </div>
          )}
          <nav className="header-nav" aria-label="Navigation">
            <NavLink to="/search" title={t('nav.search')}>
              <Icon name="search" />
              <span className="nav-label">{t('nav.search')}</span>
            </NavLink>
            <NavLink to="/favorites" title={t('nav.favorites')}>
              <Icon name="star" />
              <span className="nav-label">{t('nav.favorites')}</span>
            </NavLink>
            <div className="lang-toggle" role="group" aria-label={t('lang.switch')}>
              {UI_LANGUAGES.map((l) => (
                <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)} lang={l}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="footer">
        <span>
          {config.appName} · {t('footer.ai')}
        </span>
        <span>
          <Link to="/review">{t('nav.review')}</Link>
        </span>
      </footer>
    </>
  );
}
