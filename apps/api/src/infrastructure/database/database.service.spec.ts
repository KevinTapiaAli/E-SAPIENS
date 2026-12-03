import { EventEmitter } from 'node:events';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { DatabaseService } from './database.service';

jest.mock('pg', () => ({ Pool: jest.fn() }));

type FakeClient = EventEmitter & { query: jest.Mock; release: jest.Mock };

function setup(config: Record<string, string> = {}) {
  const client = Object.assign(new EventEmitter(), {
    query: jest.fn().mockResolvedValue({ rows: [] }),
    release: jest.fn(),
  }) as FakeClient;
  const pool = Object.assign(new EventEmitter(), {
    query: jest.fn(),
    connect: jest.fn().mockResolvedValue(client),
    end: jest.fn().mockResolvedValue(undefined),
  });
  (Pool as unknown as jest.Mock).mockImplementation(() => pool);
  const service = new DatabaseService(
    new ConfigService({ DATABASE_URL: 'postgresql://db/test', ...config }),
  );
  const statements = () => client.query.mock.calls.map(([sql]) => sql);
  return { service, pool, client, statements };
}

describe('DatabaseService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('no arranca sin DATABASE_URL', () => {
    // ConfigService recurre a process.env; CI define DATABASE_URL.
    const previous = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      expect(() => new DatabaseService(new ConfigService({}))).toThrow(
        'DATABASE_URL is not configured',
      );
      expect(Pool).not.toHaveBeenCalled();
    } finally {
      if (previous !== undefined) process.env.DATABASE_URL = previous;
    }
  });

  it.each(['0', '101', '2.5', 'diez'])(
    'rechaza DATABASE_POOL_MAX=%s',
    (value) => {
      expect(() => setup({ DATABASE_POOL_MAX: value })).toThrow(
        'DATABASE_POOL_MAX debe ser un entero entre 1 y 100',
      );
    },
  );

  it('configura el pool con límites de conexión y tiempo de consulta', () => {
    setup({ DATABASE_POOL_MAX: '5' });
    expect(Pool).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionString: 'postgresql://db/test',
        max: 5,
        statement_timeout: 5000,
        idle_in_transaction_session_timeout: 10000,
      }),
    );
  });

  it('confirma la transacción y devuelve la conexión al pool', async () => {
    const { service, client, statements } = setup();
    await expect(service.transaction(async () => 'listo')).resolves.toBe(
      'listo',
    );
    expect(statements()).toEqual(['BEGIN', 'COMMIT']);
    expect(client.release).toHaveBeenCalledWith(false);
    expect(client.listenerCount('error')).toBe(0);
  });

  it('revierte y propaga el error original del trabajo', async () => {
    const { service, client, statements } = setup();
    const failure = new Error('conflicto de negocio');
    await expect(
      service.transaction(() => Promise.reject(failure)),
    ).rejects.toBe(failure);
    expect(statements()).toEqual(['BEGIN', 'ROLLBACK']);
    expect(client.release).toHaveBeenCalledWith(false);
  });

  it('descarta la conexión si el ROLLBACK también falla', async () => {
    const { service, client } = setup();
    const failure = new Error('fallo original');
    client.query.mockImplementation((sql: string) =>
      sql === 'ROLLBACK'
        ? Promise.reject(new Error('conexión perdida'))
        : Promise.resolve({ rows: [] }),
    );
    await expect(
      service.transaction(() => Promise.reject(failure)),
    ).rejects.toBe(failure);
    expect(client.release).toHaveBeenCalledWith(true);
  });

  it('descarta la conexión que emitió un error durante la transacción', async () => {
    const { service, client } = setup();
    await service.transaction(async (connection) => {
      (connection as unknown as FakeClient).emit('error', new Error('reset'));
      return null;
    });
    expect(client.release).toHaveBeenCalledWith(true);
  });

  it('ping devuelve la base actual y falla si no hay filas', async () => {
    const { service, pool } = setup();
    pool.query.mockResolvedValueOnce({ rows: [{ database: 'esapiens' }] });
    await expect(service.ping()).resolves.toEqual({ database: 'esapiens' });
    pool.query.mockResolvedValueOnce({ rows: [] });
    await expect(service.ping()).rejects.toThrow('no result');
  });

  it('consulta con parámetros vacíos por defecto y cierra el pool al apagar', async () => {
    const { service, pool } = setup();
    pool.query.mockResolvedValue({ rows: [] });
    await service.query('SELECT 1');
    expect(pool.query).toHaveBeenCalledWith('SELECT 1', []);
    await service.onApplicationShutdown();
    expect(pool.end).toHaveBeenCalled();
  });

  it('registra la pérdida de conexiones inactivas sin detener el proceso', () => {
    const { pool } = setup();
    expect(() => pool.emit('error', new Error('idle reset'))).not.toThrow();
  });
});
