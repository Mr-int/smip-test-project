import type { Registry } from '../domain/pvz';

export class RegistryLoadError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'RegistryLoadError';
  }
}

/** Источник данных можно заменить, не трогая доменную логику и экран. */
export interface RegistrySource {
  load(): Promise<Registry>;
}
