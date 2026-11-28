import type { PvzPoint, Registry } from '../domain/pvz';
import { RegistryLoadError, type RegistrySource } from './registrySource';

const DEFAULT_URL = `${import.meta.env.BASE_URL}pvz-registry.json`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new RegistryLoadError(`Некорректное поле «${key}» в реестре`);
  }
  return value;
}

function parsePoint(value: unknown): PvzPoint {
  if (!isRecord(value)) {
    throw new RegistryLoadError('Некорректная запись пункта в реестре');
  }

  const type = readString(value, 'type');
  if (type !== 'ПВЗ' && type !== 'Постамат') {
    throw new RegistryLoadError(`Неизвестный тип пункта: ${type}`);
  }

  if (typeof value.available !== 'boolean') {
    throw new RegistryLoadError('Некорректное поле «available» в реестре');
  }

  return {
    code: readString(value, 'code'),
    city: readString(value, 'city'),
    address: readString(value, 'address'),
    type,
    available: value.available,
  };
}

export function parseRegistry(value: unknown): Registry {
  if (!isRecord(value) || !Array.isArray(value.points)) {
    throw new RegistryLoadError('Некорректный формат реестра ПВЗ');
  }

  return {
    checkedAt: readString(value, 'checkedAt'),
    source: readString(value, 'source'),
    points: value.points.map(parsePoint),
  };
}

export class JsonRegistrySource implements RegistrySource {
  constructor(private readonly url: string = DEFAULT_URL) {}

  async load(): Promise<Registry> {
    let response: Response;

    try {
      response = await fetch(this.url, { cache: 'no-store' });
    } catch (cause) {
      throw new RegistryLoadError('Не удалось загрузить реестр ПВЗ', { cause });
    }

    if (!response.ok) {
      throw new RegistryLoadError(`Не удалось загрузить реестр ПВЗ (HTTP ${response.status})`);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (cause) {
      throw new RegistryLoadError('Реестр ПВЗ повреждён', { cause });
    }

    return parseRegistry(payload);
  }
}

export const jsonRegistrySource = new JsonRegistrySource();
