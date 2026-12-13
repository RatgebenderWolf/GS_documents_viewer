import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { I18nProvider, useI18n } from './i18n';
import { AppProvider } from './lib/app-context';
import { DocumentPage } from './pages/DocumentPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import { ReviewPage } from './pages/ReviewPage';
import { SearchPage } from './pages/SearchPage';
import './theme.css';
import './styles.css';

function NotFound() {
  const { t } = useI18n();
  return (
    <div className="card empty">
      <h1>{t('notFound.title')}</h1>
      <Link to="/">{t('nav.home')}</Link>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <AppProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/d/:id" element={<DocumentPage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/review" element={<ReviewPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AppProvider>
    </I18nProvider>
  </StrictMode>,
);
