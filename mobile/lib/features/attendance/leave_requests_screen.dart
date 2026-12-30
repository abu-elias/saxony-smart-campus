import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/auth_state.dart';
import '../../core/motion.dart';
import '../../core/strings.dart';
import '../../theme/app_theme.dart';
import '../../widgets/seu/offline_banner.dart';
import '../../widgets/seu/status_chip.dart';

/// Fetches the signed-in student's leave / excused-absence requests.
final myLeaveRequestsProvider = FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final api = ref.read(apiProvider);
  final r = await api.dio.get('/leave-requests/mine');
  final raw = r.data['data'];
  final list = raw is List<dynamic>
      ? raw
      : (raw is Map<String, dynamic> && raw['items'] is List<dynamic>
          ? raw['items'] as List<dynamic>
          : const <dynamic>[]);
  return list.cast<Map<String, dynamic>>();
});

class LeaveRequestsScreen extends ConsumerWidget {
  const LeaveRequestsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final async = ref.watch(myLeaveRequestsProvider);
    final fmt = DateFormat.yMMMd();

    return Scaffold(
      appBar: AppBar(title: Text(s.t('leave.title'))),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: SeuColors.red,
        foregroundColor: SeuColors.white,
        onPressed: () => _showSubmitSheet(context, ref),
        icon: const Icon(Icons.add),
        label: Text(s.t('leave.newRequest')),
      ),
      body: Column(
        children: [
          const OfflineBanner(),
          Expanded(
            child: async.when(
              loading: () => const Center(
                child: CircularProgressIndicator(color: SeuColors.red),
              ),
              error: (e, _) => Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text('Error: $e', textAlign: TextAlign.center),
                      const SizedBox(height: 12),
                      OutlinedButton(
                        onPressed: () => ref.invalidate(myLeaveRequestsProvider),
                        child: Text(s.t('common.retry')),
                      ),
                    ],
                  ),
                ),
              ),
              data: (items) {
                if (items.isEmpty) {
                  return Center(
                    child: Text(
                      s.t('leave.empty'),
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: SeuColors.gray,
                          ),
                    ),
                  );
                }
                return RefreshIndicator(
                  color: SeuColors.red,
                  onRefresh: () async => ref.invalidate(myLeaveRequestsProvider),
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 88),
                    itemCount: items.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (ctx, i) {
                      final r = items[i];
                      final status = (r['status'] as String? ?? 'pending').toLowerCase();
                      final startsAt = DateTime.tryParse(r['startsAt']?.toString() ?? '');
                      final endsAt = DateTime.tryParse(r['endsAt']?.toString() ?? '');
                      final dateLabel = (startsAt != null && endsAt != null)
                          ? '${fmt.format(startsAt)} – ${fmt.format(endsAt)}'
                          : '—';
                      final tone = switch (status) {
                        'approved' => AttendanceTone.present,
                        'rejected' => AttendanceTone.absent,
                        _ => AttendanceTone.warning1,
                      };
                      final statusLabel = switch (status) {
                        'approved' => s.t('leave.approved'),
                        'rejected' => s.t('leave.rejected'),
                        _ => s.t('leave.pending'),
                      };
                      final note = r['reviewerNote'] as String?;

                      final tile = Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: SeuColors.white,
                          borderRadius: SeuRadius.lgR,
                          boxShadow: SeuShadow.tile,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    dateLabel,
                                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                          color: SeuColors.gray,
                                          fontWeight: FontWeight.w600,
                                        ),
                                  ),
                                ),
                                StatusChip(tone: tone, label: statusLabel),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              r['reason'] as String? ?? '—',
                              style: Theme.of(context).textTheme.bodyLarge,
                            ),
                            if (note != null && note.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(
                                note,
                                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                      color: SeuColors.navy,
                                    ),
                              ),
                            ],
                          ],
                        ),
                      );
                      return tile.maybeAnimate(
                        ctx,
                        (a) => a.fadeIn(duration: const Duration(milliseconds: 240)),
                        delay: Duration(milliseconds: i * 40),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _showSubmitSheet(BuildContext context, WidgetRef ref) async {
    final s = AppStrings.of(context);
    final reasonCtrl = TextEditingController();
    final formKey = GlobalKey<FormState>();
    DateTime start = DateTime.now();
    DateTime end = DateTime.now();
    bool submitting = false;
    final fmt = DateFormat.yMMMd();

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetCtx) => StatefulBuilder(
        builder: (sheetCtx, setState) => Padding(
          padding: EdgeInsets.only(
            left: 16,
            right: 16,
            top: 16,
            bottom: MediaQuery.of(sheetCtx).viewInsets.bottom + 16,
          ),
          child: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  s.t('leave.newRequest'),
                  style: Theme.of(sheetCtx).textTheme.titleLarge,
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        icon: const Icon(Icons.date_range, size: 16),
                        label: Text('${s.t('leave.startDate')}\n${fmt.format(start)}'),
                        onPressed: () async {
                          final picked = await showDatePicker(
                            context: sheetCtx,
                            initialDate: start,
                            firstDate: DateTime.now().subtract(const Duration(days: 30)),
                            lastDate: DateTime.now().add(const Duration(days: 180)),
                          );
                          if (picked != null) {
                            setState(() {
                              start = picked;
                              if (end.isBefore(start)) end = start;
                            });
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        icon: const Icon(Icons.event, size: 16),
                        label: Text('${s.t('leave.endDate')}\n${fmt.format(end)}'),
                        onPressed: () async {
                          final picked = await showDatePicker(
                            context: sheetCtx,
                            initialDate: end.isBefore(start) ? start : end,
                            firstDate: start,
                            lastDate: DateTime.now().add(const Duration(days: 180)),
                          );
                          if (picked != null) setState(() => end = picked);
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: reasonCtrl,
                  maxLines: 3,
                  decoration: InputDecoration(
                    labelText: s.t('leave.reason'),
                    hintText: s.t('leave.reasonHint'),
                  ),
                  validator: (v) =>
                      (v == null || v.trim().isEmpty) ? s.t('leave.reasonRequired') : null,
                ),
                const SizedBox(height: 16),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: SeuColors.red,
                    foregroundColor: SeuColors.white,
                  ),
                  onPressed: submitting
                      ? null
                      : () async {
                          if (!(formKey.currentState?.validate() ?? false)) return;
                          setState(() => submitting = true);
                          try {
                            await ref.read(apiProvider).dio.post(
                              '/leave-requests',
                              data: {
                                'startsAt': start.toUtc().toIso8601String(),
                                'endsAt': end.toUtc().toIso8601String(),
                                'reason': reasonCtrl.text.trim(),
                              },
                            );
                            ref.invalidate(myLeaveRequestsProvider);
                            if (sheetCtx.mounted) Navigator.of(sheetCtx).pop();
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(s.t('leave.submitted'))),
                              );
                            }
                          } catch (e) {
                            if (sheetCtx.mounted) {
                              ScaffoldMessenger.of(sheetCtx).showSnackBar(
                                SnackBar(content: Text('Error: $e')),
                              );
                            }
                          } finally {
                            if (sheetCtx.mounted) setState(() => submitting = false);
                          }
                        },
                  child: Text(submitting ? s.t('common.loading') : s.t('leave.submit')),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
