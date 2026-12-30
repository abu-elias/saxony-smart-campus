import { AuditService } from './audit.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('AuditService', () => {
  let svc: AuditService;
  let prisma: {
    auditLog: {
      create: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      auditLog: {
        create: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    svc = new AuditService(prisma as unknown as PrismaService);
  });

  it('swallows DB errors on record so primary mutations never fail', async () => {
    prisma.auditLog.create.mockRejectedValue(new Error('DB down'));
    await expect(
      svc.record({ universityId: 'uni-1', action: 'user.create' }),
    ).resolves.toBeUndefined();
  });

  it('paginates audit logs filtered by universityId and action', async () => {
    const rows = [{ id: 'a-1', action: 'user.create' }];
    prisma.$transaction.mockResolvedValue([1, rows]);

    const res = await svc.list('uni-1', 1, 25, { action: 'user' });
    expect(res.data).toEqual(rows);
    expect(res.meta).toEqual({ page: 1, pageSize: 25, total: 1, totalPages: 1 });
  });
});
