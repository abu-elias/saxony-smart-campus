'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, XCircle } from 'lucide-react';
import { api, unwrapPaginated } from '@/lib/api';
import { Button, FilterChip, Label, Td, Textarea, Th, Toolbar, Tr } from '@/components/ui';
import { EmptyState, PageHeader, StatusBadge, TableSkeleton } from '@/components/seu';
import { Modal } from '@/components/modal';
import { useToast } from '@/components/seu/toast';
import { useT } from '@/i18n/i18n';

type LeaveStatus = 'pending' | 'approved' | 'rejected';

interface LeaveRequestRow {
  id: string;
  studentId: string;
  sessionId?: string | null;
  startsAt: string;
  endsAt: string;
  reason: string;
  status: LeaveStatus;
  reviewerNote?: string | null;
  createdAt: string;
  student?: { user?: { name?: string } };
}

function statusTone(status: LeaveStatus): 'late' | 'present' | 'absent' {
  if (status === 'approved') return 'present';
  if (status === 'rejected') return 'absent';
  return 'late';
}

export default function LeaveRequestsPage() {
  const { t } = useT();
  const qc = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<LeaveStatus | ''>('');
  const [reviewing, setReviewing] = useState<{ row: LeaveRequestRow; decision: 'approved' | 'rejected' } | null>(null);
  const [note, setNote] = useState('');

  const q = useQuery({
    queryKey: ['leave-requests', page, status],
    queryFn: () =>
      unwrapPaginated<LeaveRequestRow>(
        api.get('/leave-requests', {
          params: { page, pageSize: 25, status: status || undefined },
        }),
      ),
  });

  const review = useMutation({
    mutationFn: async () => {
      if (!reviewing) return;
      return (
        await api.patch(`/leave-requests/${reviewing.row.id}/review`, {
          decision: reviewing.decision,
          note: note.trim() || undefined,
        })
      ).data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leave-requests'] });
      toast.push({
        title: reviewing?.decision === 'approved' ? t('leave.approved') : t('leave.rejected'),
        tone: 'success',
      });
      setReviewing(null);
      setNote('');
    },
    onError: (e: { message?: string }) =>
      toast.push({ title: t('errors.generic'), description: e?.message, tone: 'error' }),
  });

  return (
    <>
      <PageHeader title={t('leave.title')} description={t('leave.subtitle')} />

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <Toolbar>
          {(['', 'pending', 'approved', 'rejected'] as const).map((s) => (
            <FilterChip
              key={s || 'all'}
              active={status === s}
              onClick={() => {
                setPage(1);
                setStatus(s);
              }}
            >
              {s === '' ? t('common.all') : t(`leave.${s}`)}
            </FilterChip>
          ))}
          {q.data && (
            <span className="ml-auto text-[11px] tabnum text-muted-foreground">
              {q.data.total.toLocaleString()} {t('common.all').toLowerCase()}
            </span>
          )}
        </Toolbar>

        {q.isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : q.data && q.data.items.length === 0 ? (
          <EmptyState title={t('leave.empty')} icon={<FileText className="h-5 w-5" />} />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr>
                <Th>{t('students.title')}</Th>
                <Th>{t('leave.dates')}</Th>
                <Th>{t('leave.reason')}</Th>
                <Th>{t('common.status')}</Th>
                <Th>{t('leave.note')}</Th>
                <Th className="text-right">{t('common.actions')}</Th>
              </tr>
            </thead>
            <tbody>
              {q.data?.items.map((row, i) => (
                <Tr key={row.id} index={i}>
                  <Td className="font-medium text-foreground">
                    {row.student?.user?.name ?? row.studentId.slice(0, 8)}
                  </Td>
                  <Td className="text-[11.5px] tabnum text-muted-foreground">
                    {new Date(row.startsAt).toLocaleDateString()} – {new Date(row.endsAt).toLocaleDateString()}
                  </Td>
                  <Td className="max-w-xs truncate text-[12.5px]">{row.reason}</Td>
                  <Td>
                    <StatusBadge tone={statusTone(row.status)}>{t(`leave.${row.status}`)}</StatusBadge>
                  </Td>
                  <Td className="max-w-[200px] truncate text-[11.5px] text-muted-foreground">
                    {row.reviewerNote ?? '—'}
                  </Td>
                  <Td className="text-right">
                    {row.status === 'pending' && (
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setNote('');
                            setReviewing({ row, decision: 'approved' });
                          }}
                        >
                          <CheckCircle2 className="h-3 w-3 text-status-success" /> {t('leave.approve')}
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setNote('');
                            setReviewing({ row, decision: 'rejected' });
                          }}
                        >
                          <XCircle className="h-3 w-3 text-seu-red" /> {t('leave.reject')}
                        </Button>
                      </div>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {q.data && (
        <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="tabnum">{q.data.total} {t('common.all').toLowerCase()}</span>
          <div className="flex gap-1.5">
            <Button variant="outline" size="xs" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              {t('common.back')}
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={page * q.data.pageSize >= q.data.total}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('common.next')}
            </Button>
          </div>
        </div>
      )}

      <Modal
        open={!!reviewing}
        onOpenChange={(o) => !o && setReviewing(null)}
        title={reviewing?.decision === 'approved' ? t('leave.approve') : t('leave.reject')}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setReviewing(null)}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" disabled={review.isPending} onClick={() => review.mutate()}>
              {review.isPending ? t('common.saving') : t('common.confirm')}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-muted-foreground">{reviewing?.row.reason}</p>
          <div>
            <Label htmlFor="review-note">{t('leave.note')}</Label>
            <Textarea
              id="review-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note for the student…"
            />
          </div>
        </div>
      </Modal>
    </>
  );
}
