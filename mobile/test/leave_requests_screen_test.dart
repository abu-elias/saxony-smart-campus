import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:saxony_smart_campus/features/attendance/leave_requests_screen.dart';
import 'package:saxony_smart_campus/widgets/seu/offline_banner.dart';

Widget _wrapLeave(List<Override> overrides, {Locale locale = const Locale('en')}) {
  return ProviderScope(
    overrides: [
      connectivityProvider.overrideWith((_) => Stream.value(true)),
      ...overrides,
    ],
    child: MaterialApp(
      locale: locale,
      supportedLocales: const [Locale('en'), Locale('ar')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ],
      home: const LeaveRequestsScreen(),
    ),
  );
}

void main() {
  testWidgets('LeaveRequestsScreen renders empty state', (tester) async {
    await tester.pumpWidget(
      _wrapLeave([
        myLeaveRequestsProvider.overrideWith((_) async => const []),
      ]),
    );
    await tester.pumpAndSettle();
    expect(find.text('No leave requests yet.'), findsOneWidget);
    expect(find.text('New request'), findsOneWidget);
  });

  testWidgets('LeaveRequestsScreen renders requests with status chips and opens sheet', (tester) async {
    await tester.pumpWidget(
      _wrapLeave([
        myLeaveRequestsProvider.overrideWith(
          (_) async => [
            {
              'id': 'lr-1',
              'startsAt': '2026-05-01T00:00:00.000Z',
              'endsAt': '2026-05-02T00:00:00.000Z',
              'reason': 'Medical appointment',
              'status': 'approved',
              'reviewerNote': 'Approved by office',
            },
            {
              'id': 'lr-2',
              'startsAt': '2026-05-05T00:00:00.000Z',
              'endsAt': '2026-05-05T00:00:00.000Z',
              'reason': 'Family emergency',
              'status': 'pending',
            },
          ],
        ),
      ]),
    );
    await tester.pumpAndSettle();
    expect(find.text('Medical appointment'), findsOneWidget);
    expect(find.text('Approved by office'), findsOneWidget);
    expect(find.text('Approved'), findsOneWidget);
    expect(find.text('Pending'), findsOneWidget);

    await tester.tap(find.text('New request'));
    await tester.pumpAndSettle();
    expect(find.text('Submit request'), findsOneWidget);
  });
}
