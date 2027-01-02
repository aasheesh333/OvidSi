import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:intl/intl.dart';

import '../../../core/core.dart' hide TemplateFonts;
import '../../../data/data.dart' hide TemplateFonts;

/// Asks for a date on three wheels. Completes with `yyyy-mm-dd`, with '' when the person cleared it, and with null
/// when they closed the sheet without choosing.
Future<String?> pickDate(
  BuildContext context, {
  required String label,
  required String value,
  String suggested = '',
  bool canClear = false,
  DateTime? today,
}) => showGlassSheet<String>(
  context,
  label: label,
  builder: (context) => _DateWheels(
    label: label,
    start: parseDate(value) ?? parseDate(suggested),
    today: today ?? DateTime.now(),
    canClear: canClear && value.isNotEmpty,
  ),
);

/// Asks for a time of day on three wheels. Completes with `HH:mm`, '' or null, as [pickDate] does.
Future<String?> pickTime(
  BuildContext context, {
  required String label,
  required String value,
  String suggested = '',
  bool canClear = true,
}) => showGlassSheet<String>(
  context,
  label: label,
  builder: (context) => _TimeWheels(
    label: label,
    start: isTime(value) ? value : (isTime(suggested) ? suggested : '18:00'),
    canClear: canClear && value.isNotEmpty,
  ),
);

class _DateWheels extends StatefulWidget {
  const _DateWheels({required this.label, required this.start, required this.today, required this.canClear});
  final String label;
  final DateTime? start;
  final DateTime today;
  final bool canClear;

  @override
  State<_DateWheels> createState() => _DateWheelsState();
}

class _DateWheelsState extends State<_DateWheels> {
  // A celebration is planned some weeks ahead, so that is where an empty field starts.
  late final DateTime _first = widget.start ?? widget.today.add(const Duration(days: 30));
  late int _day = _first.day, _month = _first.month, _year = _first.year;
  late final int _firstYear = math.min(_first.year, widget.today.year - 1);
  late final int _lastYear = math.max(_first.year, widget.today.year + 6);

  static final _months = [for (var month = 1; month <= 12; month++) DateFormat.MMMM('en').format(DateTime(2024, month))];

  int get _days => DateTime.utc(_year, _month + 1, 0).day;
  String get _value => dateText(DateTime.utc(_year, _month, math.min(_day, _days)));

  @override
  Widget build(BuildContext context) => _WheelSheet(
    label: widget.label,
    value: '${weekdayName(_value)}, ${longDate(_value)}',
    canClear: widget.canClear,
    result: () => _value,
    wheels: [
      GlassWheel(
        key: const ValueKey('wheel-day'),
        label: 'Day',
        flex: 2,
        items: [for (var day = 1; day <= _days; day++) '$day'],
        index: math.min(_day, _days) - 1,
        onChanged: (at) => setState(() => _day = at + 1),
      ),
      GlassWheel(
        key: const ValueKey('wheel-month'),
        label: 'Month',
        flex: 5,
        items: _months,
        index: _month - 1,
        onChanged: (at) => setState(() => _month = at + 1),
      ),
      GlassWheel(
        key: const ValueKey('wheel-year'),
        label: 'Year',
        flex: 3,
        items: [for (var year = _firstYear; year <= _lastYear; year++) '$year'],
        index: _year - _firstYear,
        onChanged: (at) => setState(() => _year = _firstYear + at),
      ),
    ],
  );
}

class _TimeWheels extends StatefulWidget {
  const _TimeWheels({required this.label, required this.start, required this.canClear});
  final String label, start;
  final bool canClear;

  @override
  State<_TimeWheels> createState() => _TimeWheelsState();
}

class _TimeWheelsState extends State<_TimeWheels> {
  late int _hour = int.parse(widget.start.substring(0, 2));
  late int _minute = int.parse(widget.start.substring(3));

  /// Every five minutes, and the minute that was chosen before, whatever it was.
  late final List<int> _minutes = {for (var m = 0; m < 60; m += 5) m, _minute}.toList()..sort();

  String get _value => timeText(_hour, _minute);

  @override
  Widget build(BuildContext context) => _WheelSheet(
    label: widget.label,
    value: clockTime(_value),
    canClear: widget.canClear,
    result: () => _value,
    wheels: [
      GlassWheel(
        key: const ValueKey('wheel-hour'),
        label: 'Hour',
        flex: 3,
        items: [for (var hour = 1; hour <= 12; hour++) '$hour'],
        index: (_hour + 11) % 12,
        onChanged: (at) => setState(() => _hour = (at + 1) % 12 + (_hour >= 12 ? 12 : 0)),
      ),
      GlassWheel(
        key: const ValueKey('wheel-minute'),
        label: 'Minute',
        flex: 3,
        items: [for (final minute in _minutes) minute.toString().padLeft(2, '0')],
        index: _minutes.indexOf(_minute),
        onChanged: (at) => setState(() => _minute = _minutes[at]),
      ),
      GlassWheel(
        key: const ValueKey('wheel-half'),
        label: 'Morning or evening',
        flex: 3,
        items: const ['am', 'pm'],
        index: _hour >= 12 ? 1 : 0,
        onChanged: (at) => setState(() => _hour = _hour % 12 + at * 12),
      ),
    ],
  );
}

/// The sheet around a row of wheels: what is being asked, the value in words as it turns, and one way out.
class _WheelSheet extends StatelessWidget {
  const _WheelSheet({
    required this.label,
    required this.value,
    required this.wheels,
    required this.result,
    required this.canClear,
  });
  final String label, value;
  final List<GlassWheel> wheels;
  final String Function() result;
  final bool canClear;

  @override
  Widget build(BuildContext context) {
    final extent = GlassWheel.extentOf(context);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 2, 4, 0),
          child: Text(label, style: OvType.label),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 2, 4, 14),
          // Read out by the wheels themselves as they turn.
          child: ExcludeSemantics(child: OvHeading(value, key: const ValueKey('wheel-value'))),
        ),
        GlassSurface(
          tone: GlassTone.well,
          shape: const GlassShape(30),
          child: SizedBox(
            height: extent * 5,
            child: Stack(
              alignment: Alignment.center,
              children: [
                // One drop across all wheels marks what is chosen.
                Positioned(
                  left: 8,
                  right: 8,
                  height: extent,
                  child: const ExcludeSemantics(child: GlassSurface(tone: GlassTone.clear, shape: GlassShape.pill)),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: Row(children: wheels),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            if (canClear)
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: GlassButton.quiet(label: 'Clear', height: 56, onPressed: () => Navigator.pop(context, '')),
              ),
            Expanded(
              child: GlassButton(label: 'Done', icon: OvIcons.check, onPressed: () => Navigator.pop(context, result())),
            ),
          ],
        ),
      ],
    );
  }
}

/// One wheel. It turns under the finger and settles on a value; arrow keys and a screen reader step through it.
class GlassWheel extends StatefulWidget {
  const GlassWheel({
    super.key,
    required this.label,
    required this.items,
    required this.index,
    required this.onChanged,
    this.flex = 1,
  });

  /// What is being chosen, for screen readers.
  final String label;
  final List<String> items;
  final int index;
  final ValueChanged<int> onChanged;
  final int flex;

  /// The height of one value, which grows with the text.
  static double extentOf(BuildContext context) => math.max(46, MediaQuery.textScalerOf(context).scale(20) + 20);

  @override
  State<GlassWheel> createState() => _GlassWheelState();
}

class _GlassWheelState extends State<GlassWheel> {
  late final _wheel = FixedExtentScrollController(initialItem: widget.index);
  bool _focused = false;

  @override
  void didUpdateWidget(GlassWheel old) {
    super.didUpdateWidget(old);
    // February has fewer days than the month the wheel came from.
    if (_wheel.hasClients && _wheel.selectedItem != widget.index && !_wheel.position.isScrollingNotifier.value) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _wheel.hasClients && _wheel.selectedItem != widget.index) _wheel.jumpToItem(widget.index);
      });
    }
  }

  @override
  void dispose() {
    _wheel.dispose();
    super.dispose();
  }

  void _step(int by) {
    final to = widget.index + by;
    if (to < 0 || to >= widget.items.length) return;
    if (reducedMotionOf(context)) {
      _wheel.jumpToItem(to);
    } else {
      _wheel.animateToItem(to, duration: const Duration(milliseconds: 260), curve: Curves.easeOutCubic);
    }
  }

  KeyEventResult _key(FocusNode node, KeyEvent event) {
    if (event is KeyUpEvent) return KeyEventResult.ignored;
    if (event.logicalKey == LogicalKeyboardKey.arrowDown) {
      _step(1);
    } else if (event.logicalKey == LogicalKeyboardKey.arrowUp) {
      _step(-1);
    } else {
      return KeyEventResult.ignored;
    }
    return KeyEventResult.handled;
  }

  @override
  Widget build(BuildContext context) {
    final extent = GlassWheel.extentOf(context);
    final last = widget.items.length - 1;
    return Expanded(
      flex: widget.flex,
      child: Semantics(
        container: true,
        label: widget.label,
        value: widget.items[widget.index],
        increasedValue: widget.index < last ? widget.items[widget.index + 1] : null,
        decreasedValue: widget.index > 0 ? widget.items[widget.index - 1] : null,
        onIncrease: widget.index < last ? () => _step(1) : null,
        onDecrease: widget.index > 0 ? () => _step(-1) : null,
        child: ExcludeSemantics(
          child: Focus(
            onKeyEvent: _key,
            onFocusChange: (on) => setState(() => _focused = on),
            child: DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(22),
                border: Border.all(
                  color: _focused && FocusManager.instance.highlightMode == FocusHighlightMode.traditional
                      ? OvColors.focus
                      : const Color(0x00000000),
                  width: 2,
                ),
              ),
              child: ListWheelScrollView.useDelegate(
                controller: _wheel,
                itemExtent: extent,
                physics: const FixedExtentScrollPhysics(parent: BouncingScrollPhysics()),
                diameterRatio: 1.5,
                perspective: .0028,
                overAndUnderCenterOpacity: .42,
                onSelectedItemChanged: (at) {
                  Haptics.select();
                  widget.onChanged(at);
                },
                childDelegate: ListWheelChildBuilderDelegate(
                  childCount: widget.items.length,
                  builder: (context, at) => Center(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                        child: Text(
                          widget.items[at],
                          maxLines: 1,
                          style: OvType.input.copyWith(
                            fontSize: 20,
                            fontWeight: at == widget.index ? FontWeight.w700 : FontWeight.w500,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
