import { describe, expect, it } from 'vitest';
import { formatCheckedAt, searchPoints, verifyPointCode, type Registry } from './pvz';

const registry: Registry = {
  source: 'тестовый реестр',
  checkedAt: '2026-11-28',
  points: [
    {
      code: 'CHB-001',
      city: 'Чебоксары',
      address: 'ул. Мичмана Павлова, 76',
      type: 'ПВЗ',
      available: true,
    },
    {
      code: 'CHB-002',
      city: 'Чебоксары',
      address: 'ул. Университетская, с32',
      type: 'Постамат',
      available: true,
    },
    {
      code: 'CHB-010',
      city: 'Чебоксары',
      address: 'ул. Советская, 14',
      type: 'ПВЗ',
      available: false,
    },
    {
      code: 'MSK-001',
      city: 'Москва',
      address: 'ул. Новопеределкинская, 13А',
      type: 'Постамат',
      available: true,
    },
  ],
};

describe('searchPoints', () => {
  it('находит по городу без учёта регистра и лишних пробелов', () => {
    expect(searchPoints('  ЧЕБОКСАРЫ  ', registry).map((point) => point.code)).toEqual([
      'CHB-001',
      'CHB-002',
    ]);
  });

  it('находит по части адреса и по коду', () => {
    expect(searchPoints('  мичмана   павлова  ', registry).map((point) => point.code)).toEqual([
      'CHB-001',
    ]);
    expect(searchPoints('chb-001', registry).map((point) => point.code)).toEqual(['CHB-001']);
    expect(searchPoints('msk-001', registry).map((point) => point.code)).toEqual(['MSK-001']);
  });

  it('поддерживает токены из разных полей: город + часть адреса', () => {
    expect(searchPoints('Чебоксары Павлова', registry).map((point) => point.code)).toEqual([
      'CHB-001',
    ]);
  });

  it('считает постаматы пунктами выдачи', () => {
    expect(searchPoints('Университетская', registry).map((point) => point.code)).toEqual([
      'CHB-002',
    ]);
  });

  it('исключает недоступные пункты из результатов', () => {
    expect(searchPoints('Советская', registry)).toEqual([]);
    expect(searchPoints('CHB-010', registry)).toEqual([]);
    expect(searchPoints('', registry).map((point) => point.code)).toEqual([
      'CHB-001',
      'CHB-002',
      'MSK-001',
    ]);
  });

  it('не находит адрес без пункта выдачи', () => {
    expect(searchPoints('ул. Ленина, 1', registry)).toEqual([]);
  });
});

describe('verifyPointCode', () => {
  it('возвращает пункт из реестра для известного доступного кода', () => {
    expect(verifyPointCode(' chb-001 ', registry)).toEqual(registry.points[0]);
  });

  it('отклоняет недоступный код', () => {
    expect(verifyPointCode('CHB-010', registry)).toBeNull();
  });

  it('отклоняет неизвестный код и адрес, введённый вместо кода', () => {
    expect(verifyPointCode('CHB-999', registry)).toBeNull();
    expect(verifyPointCode('ул. Ленина, 1', registry)).toBeNull();
    expect(verifyPointCode('', registry)).toBeNull();
    expect(verifyPointCode('CHB-001', null)).toBeNull();
  });
});

describe('formatCheckedAt', () => {
  it('форматирует дату проверки по-русски', () => {
    expect(formatCheckedAt('2026-11-28')).toBe('28 ноября 2026 г.');
  });
});
