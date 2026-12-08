import { isDatabaseUnavailable } from './database-errors';

const coded = (code: string, message = 'detalle interno') =>
  Object.assign(new Error(message), { code });

describe('isDatabaseUnavailable', () => {
  it.each([
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
    'EAI_AGAIN',
  ])('clasifica el error de conexión %s', (code) =>
    expect(isDatabaseUnavailable(coded(code))).toBe(true),
  );

  it.each([
    '08000',
    '08001',
    '08003',
    '08004',
    '08006',
    '57P01',
    '57P02',
    '57P03',
    '53300',
    '3D000',
  ])('clasifica el SQLSTATE de disponibilidad %s', (code) =>
    expect(isDatabaseUnavailable(coded(code))).toBe(true),
  );

  it.each([
    'timeout exceeded when trying to connect',
    'Connection terminated due to connection timeout',
    'Connection terminated unexpectedly',
    'timeout expired',
  ])('clasifica el fallo de conexión del pool de pg: %s', (message) =>
    expect(isDatabaseUnavailable(new Error(message))).toBe(true),
  );

  it('recorre cause, driverError de TypeORM y AggregateError', () => {
    expect(
      isDatabaseUnavailable(
        new Error('Connection terminated due to connection timeout', {
          cause: coded('ECONNREFUSED'),
        }),
      ),
    ).toBe(true);
    expect(
      isDatabaseUnavailable(
        Object.assign(new Error('query failed'), {
          driverError: coded('57P01'),
        }),
      ),
    ).toBe(true);
    expect(
      isDatabaseUnavailable(
        new AggregateError([coded('ECONNREFUSED'), coded('ECONNREFUSED')]),
      ),
    ).toBe(true);
  });

  it.each([
    ['restricción única', coded('23505')],
    ['sintaxis', coded('42601')],
    ['tipo inválido', coded('22P02')],
    ['statement_timeout', coded('57014')],
    ['violación de FK', coded('23503')],
    ['error genérico', new Error('Database health query returned no result')],
    ['mensaje similar no exacto', new Error('timeout expired while reading')],
    ['objeto sin Error', { message: 'timeout expired' }],
    ['TypeORM con error de consulta', { driverError: coded('23505') }],
  ])('mantiene como error normal: %s', (_label, error) =>
    expect(isDatabaseUnavailable(error)).toBe(false),
  );

  it('ignora valores no objeto y ciclos profundos', () => {
    expect(isDatabaseUnavailable(undefined)).toBe(false);
    expect(isDatabaseUnavailable('ECONNREFUSED')).toBe(false);
    const loop: { cause?: unknown } = {};
    loop.cause = loop;
    expect(isDatabaseUnavailable(loop)).toBe(false);
  });
});
