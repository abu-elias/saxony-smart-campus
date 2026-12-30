import { ReportsService } from './reports.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ReportsService', () => {
  let svc: ReportsService;
  let prisma: {
    attendanceSession: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
    };
    subject: {
      findFirst: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      attendanceSession: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      subject: {
        findFirst: jest.fn(),
      },
    };
    svc = new ReportsService(prisma as unknown as PrismaService);
  });

  it('throws when session does not exist in tenant', async () => {
    prisma.attendanceSession.findFirst.mockResolvedValue(null);
    await expect(svc.sessionReport('uni-1', 'missing')).rejects.toThrow();
  });

  it('formats session report CSV with proper quoting', async () => {
    const startedAt = new Date('2026-05-01T08:00:00.000Z');
    const scannedAt = new Date('2026-05-01T08:05:00.000Z');
    prisma.attendanceSession.findFirst.mockResolvedValue({
      id: 'sess-1',
      startedAt,
      endedAt: null,
      presentCount: 1,
      lateCount: 0,
      absentCount: 0,
      scheduleSlot: {
        subject: { name: 'Math 1', code: 'MATH101' },
        section: { name: 'Sec A' },
        room: { name: 'Hall 1' },
        doctor: { user: { name: 'Dr. Ali' } },
      },
      records: [
        {
          status: 'present',
          scannedAt,
          gpsDistance: 12,
          isManual: false,
          manualReason: 'Note, "quoted"',
          student: { studentId: 'S001', user: { id: 'u-1', name: 'Ahmed, Ali' } },
        },
      ],
    });

    const report = await svc.sessionReport('uni-1', 'sess-1');
    const csv = svc.toCsvSession(report);
    expect(csv).toContain('studentId,name,externalId,status,scannedAt,gpsDistance,isManual,manualReason');
    expect(csv).toContain('"Ahmed, Ali"');
    expect(csv).toContain('"Note, ""quoted"""');
  });

  it('computes subject attendanceRate roll-up and CSV output', async () => {
    prisma.subject.findFirst.mockResolvedValue({ id: 'sub-1', code: 'CS101', name: 'Intro CS' });
    prisma.attendanceSession.findMany.mockResolvedValue([
      {
        id: 's1',
        startedAt: new Date('2026-05-01T08:00:00.000Z'),
        endedAt: new Date('2026-05-01T09:30:00.000Z'),
        presentCount: 8,
        lateCount: 2,
        absentCount: 0,
        records: [],
        scheduleSlot: { section: { name: 'Sec A' } },
      },
      {
        id: 's2',
        startedAt: new Date('2026-05-02T08:00:00.000Z'),
        endedAt: null,
        presentCount: 5,
        lateCount: 0,
        absentCount: 5,
        records: [],
        scheduleSlot: { section: { name: 'Sec B' } },
      },
    ]);

    const report = await svc.subjectReport('uni-1', 'sub-1');
    expect(report.sessionCount).toBe(2);
    expect(report.totals).toEqual({ present: 13, late: 2, absent: 5 });
    expect(report.attendanceRate).toBe(75);

    const csv = svc.toCsvSubject(report);
    expect(csv).toContain('sessionId,section,startedAt,endedAt,present,late,absent');
    expect(csv).toContain('s1,Sec A');
    expect(csv).toContain('s2,Sec B');
  });
});
