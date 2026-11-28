import { useCallback, useEffect, useState } from 'react';
import type { Registry } from '../domain/pvz';
import { RegistryLoadError, type RegistrySource } from '../services/registrySource';

type Status = 'loading' | 'ready' | 'error';

interface RegistryState {
  status: Status;
  registry: Registry | null;
  error: string | null;
}

export interface RegistryController extends RegistryState {
  retry: () => void;
}

const INITIAL_STATE: RegistryState = { status: 'loading', registry: null, error: null };

export function useRegistry(source: RegistrySource): RegistryController {
  const [state, setState] = useState<RegistryState>(INITIAL_STATE);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState(INITIAL_STATE);

    source
      .load()
      .then((registry) => {
        if (!cancelled) setState({ status: 'ready', registry, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message =
          error instanceof RegistryLoadError
            ? error.message
            : 'Не удалось загрузить реестр ПВЗ';
        setState({ status: 'error', registry: null, error: message });
      });

    return () => {
      cancelled = true;
    };
  }, [source, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { ...state, retry };
}
