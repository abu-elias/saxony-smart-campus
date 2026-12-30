import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:saxony_smart_campus/core/strings.dart';

void main() {
  group('AppStrings', () {
    test('resolves English strings and marks LTR', () {
      final s = AppStrings.fromLocale(const Locale('en'));
      expect(s.isRtl, isFalse);
      expect(s.t('auth.signIn'), 'Sign in');
      expect(s.t('leave.title'), 'Leave Requests');
    });

    test('resolves Arabic strings and marks RTL', () {
      final s = AppStrings.fromLocale(const Locale('ar'));
      expect(s.isRtl, isTrue);
      expect(s.t('auth.signIn'), 'تسجيل الدخول');
      expect(s.t('leave.title'), 'طلبات الإجازة');
    });

    test('interpolates counts cleanly', () {
      final en = AppStrings.fromLocale(const Locale('en'));
      final ar = AppStrings.fromLocale(const Locale('ar'));
      expect(en.count('doctor.scansSoFar', 12), '12 scans so far');
      expect(ar.count('doctor.scansSoFar', 7), '7 مسح حتى الآن');
    });

    test('falls back to key when missing in both locales', () {
      final s = AppStrings.fromLocale(const Locale('ar'));
      expect(s.t('does.not.exist'), 'does.not.exist');
    });
  });
}
