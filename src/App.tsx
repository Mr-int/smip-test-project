import { useMemo, useState, type ChangeEvent } from 'react';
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

  function handleQueryChange(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
    resetChoice();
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
        <h1>Выбор пункта выдачи СДЭК</h1>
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
            <div className="search-input">
              <span className="search-input__icon" aria-hidden="true">
                ⌕
              </span>
              <input
                id="search"
                type="search"
                className="search-input__control"
                value={query}
                onChange={handleQueryChange}
                placeholder="Например: Чебоксары Мичмана или CHB-001"
                autoComplete="off"
              />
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
                          className={`card${selectedCode === point.code ? ' card--selected' : ''}`}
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
            <div className="search-input">
              <span className="search-input__icon" aria-hidden="true">
                #
              </span>
              <input
                id="code"
                type="text"
                className="search-input__control"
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
