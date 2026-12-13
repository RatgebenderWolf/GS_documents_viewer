import { useState } from 'react';
import type { FacetKey, FacetValue } from '../../../shared/types';
import { useI18n } from '../i18n';
import { useApp } from '../lib/app-context';
import { Icon } from './Icon';

const VISIBLE = 8;

interface Props {
  facets: Partial<Record<FacetKey, FacetValue[]>>;
  /** Auswahl aus der URL – reagiert sofort, ohne auf den Server zu warten. */
  selected: Partial<Record<FacetKey, string[]>>;
  onToggle: (facet: FacetKey, value: string) => void;
  onReset: () => void;
  hasActive: boolean;
  open: boolean;
  onClose: () => void;
  total: number;
}

/** Filterspalte (Desktop) bzw. ausklappbares Vollbild-Panel (Smartphone). */
export function FilterPanel({ facets, selected, onToggle, onReset, hasActive, open, onClose, total }: Props) {
  const { t } = useI18n();
  const { config } = useApp();
  return (
    <aside className={`filters${open ? ' open' : ''}`} aria-label={t('filters.title')}>
      <div className="filters-head">
        <h2 style={{ margin: 0 }}>{t('filters.title')}</h2>
        {open && (
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label={t('filters.close')}>
            <Icon name="close" />
          </button>
        )}
      </div>
      {config.facets.map((key) => {
        const sel = selected[key] ?? [];
        const known = facets[key] ?? [];
        const values = [
          ...known.map((v) => ({ ...v, selected: sel.includes(v.value) })),
          ...sel.filter((s) => !known.some((v) => v.value === s)).map((value) => ({ value, count: 0, selected: true })),
        ].filter((v) => v.count > 0 || v.selected);
        if (!values.length) return null;
        return <Facet key={key} facet={key} values={values} onToggle={onToggle} />;
      })}
      <div className="drawer-foot">
        {hasActive && (
          <button className="btn" onClick={onReset}>
            {t('filters.reset')}
          </button>
        )}
        <button className="btn btn-primary" onClick={onClose}>
          {t('filters.apply', { count: total })}
        </button>
      </div>
    </aside>
  );
}

function Facet({ facet, values, onToggle }: { facet: FacetKey; values: FacetValue[]; onToggle: Props['onToggle'] }) {
  const { t } = useI18n();
  const { label } = useApp();
  const [expanded, setExpanded] = useState(false);
  const anySelected = values.some((v) => v.selected);
  // Ausgewählte Werte immer sichtbar, auch wenn sie hinter "weitere" lägen
  const shown = expanded ? values : values.filter((v, i) => i < VISIBLE || v.selected);
  const hidden = values.length - shown.length;
  return (
    <details className="facet" open={anySelected || ['category', 'workplaces', 'products'].includes(facet) || undefined}>
      <summary>
        <span>{t(`facet.${facet}`)}</span>
        <span className="chev">
          <Icon name="chevron" />
        </span>
      </summary>
      <ul className="facet-values">
        {shown.map((v) => (
          <li key={v.value}>
            <label className={v.count === 0 ? 'zero' : undefined}>
              <input type="checkbox" checked={v.selected} onChange={() => onToggle(facet, v.value)} />
              <span className="val">{facet === 'mediaType' ? t(`type.${v.value}`) : label(v.value, facet)}</span>
              <span className="cnt">{v.count}</span>
            </label>
          </li>
        ))}
      </ul>
      {(hidden > 0 || expanded) && values.length > VISIBLE && (
        <button className="facet-more" onClick={() => setExpanded(!expanded)}>
          {expanded ? t('filters.less') : t('filters.more', { count: hidden })}
        </button>
      )}
    </details>
  );
}
