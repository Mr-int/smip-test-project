import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { Registry } from './domain/pvz';
import type { RegistrySource } from './services/registrySource';

const registry: Registry = {
  source: 'Каталог ПВЗ СДЭК (демо-выгрузка, коды синтетические)',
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

const workingSource: RegistrySource = { load: vi.fn().mockResolvedValue(registry) };

function setup(source: RegistrySource = workingSource): UserEvent {
  const user = userEvent.setup();
  render(<App source={source} />);
  return user;
}

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('показывает только доступные пункты и дату проверки данных', async () => {
    setup();

    expect(await screen.findByText('CHB-001')).toBeInTheDocument();
    expect(screen.getByText('CHB-002')).toBeInTheDocument();
    expect(screen.queryByText('CHB-010')).not.toBeInTheDocument();
    expect(screen.getByText(/Дата проверки данных: 28 ноября 2026 г./)).toBeInTheDocument();
  });

  it('показывает пустую выдачу и отключает подтверждение', async () => {
    const user = setup();
    const search = await screen.findByLabelText(/город, часть адреса/i);

    await user.type(search, 'ул. Ленина, 1');

    expect(screen.getByText('Пункты выдачи не найдены')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Подтвердить выбор' })).toBeDisabled();
  });

  it('подтверждает выбранный пункт данными из реестра и сбрасывает выбор при поиске', async () => {
    const user = setup();

    await user.click(await screen.findByRole('button', { name: /CHB-001/ }));
    expect(screen.getByLabelText('Код ПВЗ')).toHaveValue('CHB-001');

    await user.click(screen.getByRole('button', { name: 'Подтвердить выбор' }));

    const success = screen.getByRole('status');
    expect(success).toHaveTextContent('Код: CHB-001');
    expect(success).toHaveTextContent('ул. Мичмана Павлова, 76');

    await user.type(screen.getByLabelText(/город, часть адреса/i), 'москва');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Код ПВЗ')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Подтвердить выбор' })).toBeDisabled();
  });

  it('отклоняет неизвестный код, введённый вручную', async () => {
    const user = setup();
    const code = await screen.findByLabelText('Код ПВЗ');

    await user.type(code, 'CHB-999');
    await user.click(screen.getByRole('button', { name: 'Подтвердить выбор' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Код не найден в реестре или пункт недоступен для выдачи.',
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('отклоняет недоступный код, введённый вручную', async () => {
    const user = setup();
    const code = await screen.findByLabelText('Код ПВЗ');

    await user.type(code, 'CHB-010');
    await user.click(screen.getByRole('button', { name: 'Подтвердить выбор' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Код не найден в реестре или пункт недоступен для выдачи.',
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('не подтверждает адрес, введённый вместо кода', async () => {
    const user = setup();
    const code = await screen.findByLabelText('Код ПВЗ');

    await user.type(code, 'ул. Мичмана Павлова, 76');
    await user.click(screen.getByRole('button', { name: 'Подтвердить выбор' }));

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('показывает ошибку загрузки и повторяет загрузку по кнопке', async () => {
    const load = vi
      .fn<RegistrySource['load']>()
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(registry);
    const user = setup({ load });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось загрузить реестр ПВЗ',
    );
    expect(screen.queryByLabelText(/город, часть адреса/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(await screen.findByLabelText(/город, часть адреса/i)).toBeInTheDocument();
    expect(screen.getByText(/Дата проверки данных/)).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
  });
});
