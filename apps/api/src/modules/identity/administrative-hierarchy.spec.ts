import { ForbiddenException } from '@nestjs/common';
import type { SessionUser } from '@esapiens/contracts';
import { IdentityService } from './identity.service';
import { UserManagementService } from './user-management.service';
import type { DatabaseService } from '../../infrastructure/database/database.service';

const director: SessionUser = {
  id: 'director',
  email: 'director@example.test',
  firstName: 'Director',
  lastName: 'Demo',
  timeZone: 'America/La_Paz',
  roles: ['administrador'],
  permissions: [
    'dashboard.admin',
    'academic.assign',
    'identity.manage',
    'commerce.manage',
  ],
};
const general = {
  ...director,
  id: 'general',
  roles: ['administrador_general'],
};
const authorize = IdentityService.prototype.authorize;
describe('Administrative hierarchy', () => {
  it('rejects financial access for directors even with an obsolete permission', () => {
    expect(() =>
      authorize(director, 'administrador', 'commerce.manage'),
    ).toThrow(ForbiddenException);
  });
  it('retains financial access for a permitted general administrator', () => {
    expect(() =>
      authorize(general, 'administrador', 'commerce.manage'),
    ).not.toThrow();
  });
  it('does not give general administrators implicit missing permissions', () => {
    expect(() =>
      authorize(
        { ...general, permissions: [] },
        'administrador',
        'commerce.manage',
      ),
    ).toThrow(ForbiddenException);
  });
  it('allows academic assignments for directors', () => {
    expect(() =>
      authorize(director, 'administrador', 'academic.assign'),
    ).not.toThrow();
  });
  it('blocks directors from creating other directors before database changes', async () => {
    const transaction = jest.fn();
    const service = new UserManagementService(
      { transaction } as unknown as DatabaseService,
      { authorize } as IdentityService,
    );
    await expect(
      service.create(director, {
        role: 'administrador',
        email: 'new@example.test',
        password: 'NotARealPassword123!',
        firstName: 'New',
        lastName: 'Director',
        reason: 'test account',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(transaction).not.toHaveBeenCalled();
  });
  it('protects general administrator accounts from suspension', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ estado: 'aprobado' }], rowCount: 1 })
      .mockResolvedValueOnce({
        rows: [{ codigo: 'administrador_general' }],
        rowCount: 1,
      });
    const db = {
      transaction: (work: (client: unknown) => Promise<unknown>) =>
        work({ query }),
    };
    const service = new UserManagementService(
      db as unknown as DatabaseService,
      { authorize } as IdentityService,
    );
    await expect(
      service.state(director, 'other', {
        status: 'suspendido',
        expectedStatus: 'aprobado',
        reason: 'test',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(query).toHaveBeenCalledTimes(2);
  });
});
