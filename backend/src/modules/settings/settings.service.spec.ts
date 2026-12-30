import { SettingsService } from './settings.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('SettingsService', () => {
  let svc: SettingsService;
  let prisma: {
    university: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      university: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    svc = new SettingsService(prisma as unknown as PrismaService, audit as unknown as AuditService);
  });

  it('returns default weekStartsOn and defaultLateAfterMinutes when unset', async () => {
    prisma.university.findUnique.mockResolvedValue({
      id: 'uni-1',
      name: 'SEU',
      slug: 'seu',
      settings: {},
    });

    const res = await svc.get('uni-1');
    expect(res).toEqual({
      universityId: 'uni-1',
      name: 'SEU',
      slug: 'seu',
      settings: {
        schoolYear: null,
        weekStartsOn: 6,
        defaultLateAfterMinutes: 15,
        brandLogoUrl: null,
        arabicName: null,
      },
    });
  });

  it('merges settings without storing name inside settings JSON and records audit log', async () => {
    prisma.university.findUnique
      .mockResolvedValueOnce({
        id: 'uni-1',
        name: 'SEU',
        slug: 'seu',
        settings: { schoolYear: '2025/2026', weekStartsOn: 6 },
      })
      .mockResolvedValueOnce({
        id: 'uni-1',
        name: 'Saxony Egypt University',
        slug: 'seu',
        settings: { schoolYear: '2025/2026', weekStartsOn: 6, defaultLateAfterMinutes: 10 },
      });
    prisma.university.update.mockResolvedValue({
      id: 'uni-1',
      name: 'Saxony Egypt University',
      settings: { schoolYear: '2025/2026', weekStartsOn: 6, defaultLateAfterMinutes: 10 },
    });

    const res = await svc.update('uni-1', 'admin-1', {
      name: 'Saxony Egypt University',
      defaultLateAfterMinutes: 10,
    });

    expect(prisma.university.update).toHaveBeenCalledWith({
      where: { id: 'uni-1' },
      data: {
        name: 'Saxony Egypt University',
        settings: { schoolYear: '2025/2026', weekStartsOn: 6, defaultLateAfterMinutes: 10 },
      },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'settings.update', entityId: 'uni-1' }),
    );
    expect(res.name).toBe('Saxony Egypt University');
    expect(res.settings.defaultLateAfterMinutes).toBe(10);
  });
});
