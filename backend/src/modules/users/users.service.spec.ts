import { UsersService } from './users.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('UsersService', () => {
  let svc: UsersService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    svc = new UsersService(prisma as unknown as PrismaService, audit as unknown as AuditService);
  });

  it('rejects duplicate email on create', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing' });
    await expect(
      svc.create('uni-1', 'admin-1', { name: 'A', email: 'a@seu.edu', role: 'admin' }),
    ).rejects.toThrow();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('generates temporaryPassword when password omitted on create', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'u-1',
      name: 'New Admin',
      email: 'new@seu.edu',
      role: 'admin',
      isActive: true,
      createdAt: new Date(),
    });

    const res = await svc.create('uni-1', 'admin-1', {
      name: 'New Admin',
      email: 'new@seu.edu',
      role: 'admin',
    });

    expect(res.temporaryPassword).toMatch(/^Tmp-/);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'user.create', entityId: 'u-1' }),
    );
  });

  it('prevents an admin from deleting their own account', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'admin-1',
      name: 'Me',
      email: 'me@seu.edu',
    });
    await expect(svc.remove('uni-1', 'admin-1', 'admin-1')).rejects.toThrow();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('resets password and returns temporaryPassword', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'u-2', name: 'Bob', email: 'bob@seu.edu' });
    prisma.user.update.mockResolvedValue({ id: 'u-2' });

    const res = await svc.resetPassword('uni-1', 'admin-1', 'u-2');
    expect(res.temporaryPassword).toMatch(/^Tmp-/);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'user.reset_password', entityId: 'u-2' }),
    );
  });
});
