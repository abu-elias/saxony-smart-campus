import 'dart:convert';

import 'package:hive_flutter/hive_flutter.dart';

/// Lightweight JSON cache backed by Hive for offline schedule & history access.
///
/// All operations soft-fail when Hive hasn't been initialised (e.g. widget
/// tests) so screens can safely read/write without conditional plumbing.
class OfflineCache {
  OfflineCache._();

  static const _boxName = 'seu_offline_cache';
  static Box<String>? _box;

  static Future<void> init() async {
    try {
      await Hive.initFlutter();
      _box = await Hive.openBox<String>(_boxName);
    } catch (_) {
      _box = null;
    }
  }

  static Future<void> writeList(String key, List<dynamic> items) async {
    final box = _box;
    if (box == null) return;
    try {
      await box.put(key, jsonEncode(items));
    } catch (_) {/* ignore cache write failures */}
  }

  static List<dynamic>? readList(String key) {
    final box = _box;
    if (box == null) return null;
    try {
      final raw = box.get(key);
      if (raw == null || raw.isEmpty) return null;
      final decoded = jsonDecode(raw);
      return decoded is List<dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  static Future<void> clear() async {
    try {
      await _box?.clear();
    } catch (_) {/* ignore */}
  }
}
