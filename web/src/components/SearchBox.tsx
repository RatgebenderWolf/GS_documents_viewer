import { useI18n } from '../i18n';
import { Icon } from './Icon';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  large?: boolean;
  autoFocus?: boolean;
}

export function SearchBox({ value, onChange, onSubmit, large, autoFocus }: Props) {
  const { t } = useI18n();
  return (
    <form
      role="search"
      className={`searchbox${large ? ' searchbox-lg' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
    >
      <label className="sr-only" htmlFor={large ? 'search-main' : 'search-header'}>
        {t('search.label')}
      </label>
      <span className="search-icon">
        <Icon name="search" />
      </span>
      <input
        id={large ? 'search-main' : 'search-header'}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder={t('search.placeholder')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoFocus={autoFocus}
      />
      {value && (
        <button type="button" className="btn btn-ghost btn-icon clear" onClick={() => onChange('')} aria-label={t('search.clear')}>
          <Icon name="close" />
        </button>
      )}
    </form>
  );
}
