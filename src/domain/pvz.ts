export type PointType = 'ПВЗ' | 'Постамат';

export interface PvzPoint {
  code: string;
  city: string;
  address: string;
  type: PointType;
  available: boolean;
}

export interface Registry {
  checkedAt: string;
  source: string;
  points: PvzPoint[];
}

/** Регистр, нормализованный для сравнения: регистр и лишние пробелы не важны. */
export function normalize(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLocaleLowerCase('ru-RU');
}

function searchableFields(point: PvzPoint): string[] {
  return [point.city, point.address, point.code].map(normalize);
}

/**
 * Поиск по городу, адресу и коду. Каждый токен запроса должен встретиться
 * хотя бы в одном поле, поэтому «Чебоксары Павлова» тоже работает.
 * Недоступные пункты никогда не попадают в результаты.
 */
export function searchPoints(query: string, registry: Registry): PvzPoint[] {
  const tokens = normalize(query).split(' ').filter(Boolean);

  return registry.points.filter((point) => {
    if (!point.available) return false;
    if (tokens.length === 0) return true;

    const fields = searchableFields(point);
    return tokens.every((token) => fields.some((field) => field.includes(token)));
  });
}

function normalizeCode(code: string): string {
  return normalize(code).replace(/\s+/g, '');
}

/**
 * Единственный путь к подтверждению: код должен существовать в реестре
 * и быть доступным. Возвращаемый объект берётся из реестра, а не из UI.
 */
export function verifyPointCode(code: string, registry: Registry | null): PvzPoint | null {
  if (!registry) return null;

  const wanted = normalizeCode(code);
  if (!wanted) return null;

  const point = registry.points.find((item) => normalizeCode(item.code) === wanted);
  return point?.available ? point : null;
}

export function formatCheckedAt(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return isoDate;

  const [year, month, day] = parts;
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}
