import { LeaveRequestsService } from './leave-requests.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('LeaveRequestsService', () => {
  let svc: LeaveRequestsService;
  let prisma: {
    leaveRequest: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
    };
    attendanceRecord: {
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      leaveRequest: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      attendanceRecord: {
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    svc = new LeaveRequestsService(prisma as unknown as PrismaService, audit as unknown as AuditService);
  });

  it('rejects leave request when endsAt is before startsAt', async () => {
    await expect(
      svc.createForStudent('uni-1', 'stu-1', {
        studentId: 'stu-1',
        startsAt: new Date('2026-05-10'),
        endsAt: new Date('2026-05-05'),
        reason: 'Medical',
      }),
    ).rejects.toThrow();
    expect(prisma.leaveRequest.create).not.toHaveBeenCalled();
  });

  it('creates leave request and writes audit record', async () => {
    const created = {
      id: 'lr-1',
      universityId: 'uni-1',
      studentId: 'stu-1',
      startsAt: new Date('2026-05-05'),
      endsAt: new Date('2026-05-06'),
      reason: 'Doctor note',
      status: 'pending',
    };
    prisma.leaveRequest.create.mockResolvedValue(created);

    const res = await svc.createForStudent('uni-1', 'stu-1', {
      studentId: 'stu-1',
      startsAt: created.startsAt,
      endsAt: created.endsAt,
      reason: created.reason,
    });

    expect(res).toEqual(created);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        universityId: 'uni-1',
        action: 'leave_request.create',
        entityId: 'lr-1',
      }),
    );
  });

  it('marks linked attendance record as excused when approved with sessionId', async () => {
    prisma.leaveRequest.findFirst.mockResolvedValue({
      id: 'lr-2',
      universityId: 'uni-1',
      studentId: 'stu-1',
      sessionId: 'sess-1',
      status: 'pending',
    });
    prisma.leaveRequest.update.mockResolvedValue({
      id: 'lr-2',
      status: 'approved',
      reviewerNote: 'Verified',
    });
    prisma.attendanceRecord.updateMany.mockResolvedValue({ count: 1 });

    await svc.review('uni-1', 'admin-1', 'lr-2', 'approved', 'Verified');

    expect(prisma.attendanceRecord.updateMany).toHaveBeenCalledWith({
      where: { sessionId: 'sess-1', studentId: 'stu-1' },
      data: {
        status: 'excused',
        isManual: true,
        manualReason: 'Approved leave request: Verified',
      },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'leave_request.approved',
        entityId: 'lr-2',
      }),
    );
  });

  it('does not touch attendance records when rejected', async () => {
    prisma.leaveRequest.findFirst.mockResolvedValue({
      id: 'lr-3',
      universityId: 'uni-1',
      studentId: 'stu-1',
      sessionId: 'sess-1',
      status: 'pending',
    });
    prisma.leaveRequest.update.mockResolvedValue({
      id: 'lr-3',
      status: 'rejected',
      reviewerNote: 'No attachment',
    });

    await svc.review('uni-1', 'admin-1', 'lr-3', 'rejected', 'No attachment');

    expect(prisma.attendanceRecord.updateMany).not.toHaveBeenCalled();
  });

  it('prevents re-reviewing an already reviewed request', async () => {
    prisma.leaveRequest.findFirst.mockResolvedValue({
      id: 'lr-4',
      universityId: 'uni-1',
      studentId: 'stu-1',
      status: 'approved',
    });

    await expect(svc.review('uni-1', 'admin-1', 'lr-4', 'rejected')).rejects.toThrow();
  });
});
