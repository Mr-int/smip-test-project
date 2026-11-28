import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  formatCheckedAt,
  normalize,
  searchPoints,
  verifyPointCode,
  type PvzPoint,
} from './domain/pvz';
import { useRegistry } from './hooks/useRegistry';
import { jsonRegistrySource } from './services/jsonRegistrySource';
import type { RegistrySource } from './services/registrySource';

const CONFIRM_ERROR = 'Код не найден в реестре или пункт недоступен для выдачи.';
const THEME_STORAGE_KEY = 'pvz-theme';

type ThemePreference = 'light' | 'dark' | 'system';
type ResolvedTheme = 'light' | 'dark';

const THEME_OPTIONS: ThemePreference[] = ['light', 'dark', 'system'];

const THEME_LABELS: Record<ThemePreference, string> = {
  light: 'Светлая тема',
  dark: 'Тёмная тема',
  system: 'Системная тема',
};

const THEME_ICONS: Record<ThemePreference, string> = {
  light: '☀',
  dark: '🌙',
  system: '🖥',
};

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference !== 'system') return preference;

  return typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

interface AppProps {
  source?: RegistrySource;
}

export default function App({ source = jsonRegistrySource }: AppProps) {
  const { status, registry, error, retry } = useRegistry(source);
  const [query, setQuery] = useState('');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [confirmation, setConfirmation] = useState<PvzPoint | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [themePreference, setThemePreference] =
    useState<ThemePreference>(readThemePreference);

  useEffect(() => {
    const applyTheme = () => {
      document.documentElement.dataset.theme = resolveTheme(themePreference);
    };

    applyTheme();

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themePreference);
    } catch {
      // localStorage может быть недоступен — тема всё равно применена.
    }

    if (themePreference !== 'system' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [themePreference]);

  const results = useMemo(
    () => (registry ? searchPoints(query, registry) : []),
    [query, registry],
  );
  const canConfirm =
    status === 'ready' && results.length > 0 && normalize(codeInput).length > 0;
  const selectedPoint = selectedCode
    ? results.find((point) => point.code === selectedCode) ?? null
    : null;

  function resetChoice() {
    setSelectedCode(null);
    setCodeInput('');
    setConfirmation(null);
    setConfirmError(null);
  }

  function applyQuery(value: string) {
    setQuery(value);
    resetChoice();
  }

  function handleQueryChange(event: ChangeEvent<HTMLInputElement>) {
    applyQuery(event.target.value);
  }

  function handleSelect(point: PvzPoint) {
    setSelectedCode(point.code);
    setCodeInput(point.code);
    setConfirmation(null);
    setConfirmError(null);
  }

  function handleCodeChange(event: ChangeEvent<HTMLInputElement>) {
    setCodeInput(event.target.value);
    setSelectedCode(null);
    setConfirmation(null);
    setConfirmError(null);
  }

  function handleConfirm() {
    if (!canConfirm || !registry) return;

    const point = verifyPointCode(codeInput, registry);
    if (!point) {
      setSelectedCode(null);
      setConfirmation(null);
      setConfirmError(CONFIRM_ERROR);
      return;
    }

    setConfirmation(point);
    setConfirmError(null);
  }

  function handleRetry() {
    setQuery('');
    resetChoice();
    retry();
  }

  return (
    <main className="page">
      <header className="header">
        <div className="header__top">
          <h1>Выбор пункта выдачи СДЭК</h1>
          <div className="theme-switch" role="group" aria-label="Тема оформления">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                className="theme-switch__button"
                aria-label={THEME_LABELS[option]}
                aria-pressed={themePreference === option}
                onClick={() => setThemePreference(option)}
              >
                {THEME_ICONS[option]}
              </button>
            ))}
          </div>
        </div>
        <p className="subtitle">Найдите доступный пункт, выберите его и подтвердите код.</p>
      </header>

      {status === 'loading' && (
        <div className="skeleton" role="status">
          <span className="sr-only">Загрузка реестра ПВЗ…</span>
          <span className="skeleton__line" />
          <span className="skeleton__line" />
          <span className="skeleton__line" />
          <span className="skeleton__line" />
        </div>
      )}

      {status === 'error' && (
        <div className="error" role="alert" aria-live="assertive">
          <h2 className="error__title">Не удалось загрузить реестр ПВЗ</h2>
          {error && error !== 'Не удалось загрузить реестр ПВЗ' && (
            <p className="error__text">{error}</p>
          )}
          <div className="actions">
            <button
              type="button"
              className="button button--secondary"
              onClick={handleRetry}
            >
              Повторить
            </button>
          </div>
        </div>
      )}

      {status === 'ready' && registry && (
        <>
          <p className="meta date-line">
            Источник: {registry.source} · Дата проверки данных:{' '}
            {formatCheckedAt(registry.checkedAt)}
          </p>

          <section className="section" aria-labelledby="search-title">
            <h2 id="search-title">Поиск</h2>
            <label htmlFor="search">Город, часть адреса или код ПВЗ</label>
            <div className="search-field">
              <span className="search-field__icon" aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
                  <path
                    d="M10.5 10.5L14 14"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <input
                id="search"
                type="search"
                className="search-field__input"
                value={query}
                onChange={handleQueryChange}
                placeholder="Например: Чебоксары Мичмана или CHB-001"
                autoComplete="off"
              />
              {query !== '' && (
                <button
                  type="button"
                  className="search-field__clear"
                  aria-label="Очистить поиск"
                  onClick={() => applyQuery('')}
                >
                  ×
                </button>
              )}
            </div>

            <div className="results" aria-live="polite">
              {results.length === 0 ? (
                <p className="empty">Пункты выдачи не найдены</p>
              ) : (
                <>
                  <p className="hint">
                    Найдено пунктов: <span className="count">{results.length}</span>.
                    Постаматы из реестра тоже являются пунктами выдачи.
                  </p>
                  <ul className="results-list">
                    {results.map((point) => (
                      <li key={point.code}>
                        <button
                          type="button"
                          className="card"
                          aria-pressed={selectedCode === point.code}
                          onClick={() => handleSelect(point)}
                        >
                          <span className="card__check" aria-hidden="true" />
                          <span className="card__body">
                            <span className="card__head">
                              <span className="code">{point.code}</span>
                              <span
                                className={`badge${point.type === 'Постамат' ? ' badge--postamat' : ''}`}
                              >
                                {point.type}
                              </span>
                            </span>
                            <span className="card__city">{point.city}</span>
                            <span className="card__address">{point.address}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>

          <section className="section" aria-labelledby="confirm-title">
            <h2 id="confirm-title">Подтверждение</h2>
            <p className="hint">
              Выберите пункт выше или введите код вручную — код всё равно
              проверяется по реестру.
            </p>
            <label htmlFor="code">Код ПВЗ</label>
            <div className="search-field" data-invalid={confirmError ? 'true' : undefined}>
              <span className="search-field__icon" aria-hidden="true">
                #
              </span>
              <input
                id="code"
                type="text"
                className="search-field__input"
                value={codeInput}
                onChange={handleCodeChange}
                placeholder="Например, CHB-001"
                autoComplete="off"
              />
            </div>

            {confirmation ? (
              <div className="success" role="status">
                <h3>Пункт подтверждён</h3>
                <p>
                  Код: <strong className="success__code">{confirmation.code}</strong>
                </p>
                <p>Город: {confirmation.city}</p>
                <p>
                  Адрес:{' '}
                  <strong className="success__address">{confirmation.address}</strong>
                </p>
              </div>
            ) : (
              <div className="panel">
                <span className="panel__label">Выбрано</span>
                <div className="panel__code">{codeInput || '—'}</div>
                {selectedPoint && (
                  <>
                    <div className="panel__city">{selectedPoint.city}</div>
                    <div className="panel__address">{selectedPoint.address}</div>
                  </>
                )}
                <div className="actions">
                  <button
                    type="button"
                    className="button button--primary"
                    disabled={!canConfirm}
                    onClick={handleConfirm}
                  >
                    Подтвердить выбор
                  </button>
                </div>
              </div>
            )}

            {confirmError && (
              <p className="error error--inline" role="alert">
                {confirmError}
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
