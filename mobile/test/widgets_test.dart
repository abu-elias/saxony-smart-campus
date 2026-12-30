import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:saxony_smart_campus/core/motion.dart';
import 'package:saxony_smart_campus/widgets/seu/offline_banner.dart';
import 'package:saxony_smart_campus/widgets/seu/status_chip.dart';

Widget _wrap(
  Widget child, {
  Locale locale = const Locale('en'),
  bool disableAnimations = false,
  List<Override> overrides = const [],
}) {
  return ProviderScope(
    overrides: overrides,
    child: MaterialApp(
      locale: locale,
      supportedLocales: const [Locale('en'), Locale('ar')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ],
      home: MediaQuery(
        data: MediaQueryData(disableAnimations: disableAnimations),
        child: Scaffold(body: child),
      ),
    ),
  );
}

void main() {
  testWidgets('StatusChip renders all attendance tones including excused', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const Wrap(
          children: [
            StatusChip(tone: AttendanceTone.present),
            StatusChip(tone: AttendanceTone.late),
            StatusChip(tone: AttendanceTone.absent),
            StatusChip(tone: AttendanceTone.excused),
            StatusChip(tone: AttendanceTone.warning1),
            StatusChip(tone: AttendanceTone.warning2),
            StatusChip(tone: AttendanceTone.deprivation),
          ],
        ),
      ),
    );
    expect(find.text('Present'), findsOneWidget);
    expect(find.text('Late'), findsOneWidget);
    expect(find.text('Absent'), findsOneWidget);
    expect(find.text('Excused'), findsOneWidget);
    expect(find.text('Warning 1'), findsOneWidget);
    expect(find.text('Warning 2'), findsOneWidget);
    expect(find.text('Deprivation'), findsOneWidget);
  });

  testWidgets('OfflineBanner stays hidden when online', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const OfflineBanner(),
        overrides: [connectivityProvider.overrideWith((_) => Stream.value(true))],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.wifi_off), findsNothing);
  });

  testWidgets('OfflineBanner displays localized Arabic text when offline', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const OfflineBanner(),
        locale: const Locale('ar'),
        overrides: [connectivityProvider.overrideWith((_) => Stream.value(false))],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.wifi_off), findsOneWidget);
    expect(find.text('أنت غير متصل — يتم عرض البيانات المخزنة'), findsOneWidget);
  });

  testWidgets('ReducedMotion returns Duration.zero when disableAnimations is true', (tester) async {
    Duration? observedNormal;
    Duration? observedReduced;

    await tester.pumpWidget(
      _wrap(
        Builder(builder: (ctx) {
          observedNormal = ReducedMotion.duration(ctx, const Duration(milliseconds: 280));
          return const SizedBox.shrink();
        }),
        disableAnimations: false,
      ),
    );

    await tester.pumpWidget(
      _wrap(
        Builder(builder: (ctx) {
          observedReduced = ReducedMotion.duration(ctx, const Duration(milliseconds: 280));
          return const SizedBox.shrink();
        }),
        disableAnimations: true,
      ),
    );

    expect(observedNormal, const Duration(milliseconds: 280));
    expect(observedReduced, Duration.zero);
  });
}
