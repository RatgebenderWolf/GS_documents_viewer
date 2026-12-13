import { ResultItem } from '../components/ResultItem';
import { useI18n } from '../i18n';
import { userStore, useFavorites, useRecent } from '../lib/user-store';
import { MiniList, useDocsByIds } from './HomePage';

export function FavoritesPage() {
  const { t } = useI18n();
  const favorites = useDocsByIds(useFavorites());
  const recentIds = useRecent();
  const recent = useDocsByIds(recentIds);
  return (
    <>
      <h1>{t('favorites.title')}</h1>
      <p className="muted">{t('favorites.note')}</p>
      {favorites && favorites.length === 0 && <p className="card empty">{t('home.noFavorites')}</p>}
      <ul className="result-list">
        {favorites?.map((d) => <ResultItem key={d.id} doc={d} />)}
      </ul>
      <h2>{t('home.recent')}</h2>
      <MiniList docs={recent} empty={t('home.noRecent')} />
      {recentIds.length > 0 && (
        <p>
          <button className="btn" onClick={() => userStore.clearRecent()}>
            {t('favorites.clearRecent')}
          </button>
        </p>
      )}
    </>
  );
}
