import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

/// Accessibility helper for respecting the OS "Reduce Motion" /
/// "Remove animations" setting on mobile.
class ReducedMotion {
  ReducedMotion._();

  static bool isEnabled(BuildContext context) =>
      MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  /// Returns [Duration.zero] when the user prefers reduced motion.
  static Duration duration(BuildContext context, Duration normal) =>
      isEnabled(context) ? Duration.zero : normal;
}

extension ReducedMotionWidget on Widget {
  /// Applies [build] (typically a `flutter_animate` chain) only when
  /// reduced motion is not requested by the platform.
  Widget maybeAnimate(
    BuildContext context,
    Widget Function(Animate animated) build, {
    Duration? delay,
  }) {
    if (ReducedMotion.isEnabled(context)) return this;
    return build(animate(delay: delay));
  }
}
