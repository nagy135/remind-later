import { useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Check, X } from 'lucide-react-native';
import { color } from './theme';

const revealWidth = 96;
const circumference = 2 * Math.PI * 14;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const confirmationGreen = '#138451';

export function ReminderSwipe({ children, onSettle, onDelete, restore }: {
  children: ReactNode;
  onSettle: () => Promise<boolean>;
  onDelete: () => Promise<boolean>;
  restore: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const [translate] = useState(() => new Animated.Value(0));
  const [trace] = useState(() => new Animated.Value(circumference));
  const [scale] = useState(() => new Animated.Value(1));
  const isArmed = useRef(false);
  const confirming = useRef(false);
  const width = useRef(0);
  const offset = useRef(0);
  const completing = useRef(0);
  const actions = useRef({ onSettle, onDelete });
  actions.current = { onSettle, onDelete };

  function animateConfirmation(next: boolean) {
    if (isArmed.current === next) return;
    isArmed.current = next;
    setArmed(next);
    trace.stopAnimation();
    scale.stopAnimation();
    scale.setValue(1);
    if (!next) {
      confirming.current = false;
      trace.setValue(circumference);
      return;
    }
    confirming.current = true;
    Animated.sequence([
      Animated.timing(trace, {
        toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false,
      }),
      Animated.timing(scale, { toValue: 1.13, duration: 110, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 130, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (!finished) return;
      confirming.current = false;
      if (completing.current) finishSwipe();
    });
  }

  function snap(distance: number) {
    offset.current = distance;
    setRevealed(Math.sign(distance));
    animateConfirmation(false);
    Animated.timing(translate, {
      toValue: distance, duration: 140, useNativeDriver: true,
    }).start();
  }

  function complete(direction: number) {
    if (completing.current) return;
    completing.current = direction;
    animateConfirmation(true);
    if (!confirming.current) finishSwipe();
  }

  function finishSwipe() {
    const direction = completing.current;
    const action = direction > 0 ? actions.current.onDelete : actions.current.onSettle;
    Animated.timing(translate, {
      toValue: direction * width.current, duration: 140, useNativeDriver: true,
    }).start(async ({ finished }) => {
      if (!finished || !await action()) {
        completing.current = 0;
        snap(0);
      }
    });
  }

  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      !completing.current && width.current > 0 && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4,
    onPanResponderMove: (_, { dx }) => {
      const distance = Math.max(-width.current, Math.min(width.current, offset.current + dx));
      translate.setValue(distance);
      animateConfirmation(Math.abs(distance) > width.current / 2);
    },
    onPanResponderRelease: (_, { dx }) => {
      const distance = offset.current + dx;
      const direction = Math.sign(distance);
      if (Math.abs(distance) > width.current / 2) complete(direction);
      else snap(Math.abs(distance) >= revealWidth / 2 ? direction * Math.min(revealWidth, width.current / 2) : 0);
    },
    onPanResponderTerminate: () => snap(offset.current),
  }));

  function underlay(direction: number, label: string) {
    const deleting = direction > 0;
    const visible = revealed === direction;
    const tint = deleting ? color.white : color.brand;
    const highlight = deleting ? color.white : confirmationGreen;
    const Icon = deleting ? X : Check;
    const opacity = translate.interpolate({
      inputRange: [-1, 0, 1], outputRange: deleting ? [0, 0, 1] : [1, 0, 0], extrapolate: 'clamp',
    });
    return (
      <Animated.View pointerEvents={visible ? 'box-none' : 'none'}
        importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
        style={[styles.underlay, deleting && styles.deleteUnderlay, { opacity }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} reminder`}
          disabled={!visible} onPress={() => complete(direction)} style={styles.action}>
          <Animated.View style={[styles.check, { transform: [{ scale }] }]}>
            <View pointerEvents="none" style={styles.ring}>
              <Svg width={32} height={32} viewBox="0 0 32 32">
                <AnimatedCircle cx={16} cy={16} r={14} fill="none" stroke={highlight}
                  strokeWidth={2} strokeLinecap="round" rotation={-90} origin="16,16"
                  strokeDasharray={[circumference, circumference]} strokeDashoffset={trace} />
              </Svg>
            </View>
            <Icon size={19} color={armed ? highlight : tint} strokeWidth={2.5} />
          </Animated.View>
          <Text style={[styles.label, { color: tint }]}>{label}</Text>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <View style={styles.container} onLayout={event => { width.current = event.nativeEvent.layout.width; }} {...pan.panHandlers}>
      {underlay(-1, restore ? 'Restore' : 'Settle')}
      {underlay(1, 'Delete')}
      <Animated.View style={[styles.row, { transform: [{ translateX: translate }] }]}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  row: { backgroundColor: color.paper },
  underlay: {
    ...StyleSheet.absoluteFillObject, alignItems: 'flex-end', backgroundColor: color.mint, borderRadius: 11,
  },
  deleteUnderlay: { alignItems: 'flex-start', backgroundColor: color.danger },
  action: { width: revealWidth, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  check: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  ring: { ...StyleSheet.absoluteFillObject },
  label: { fontSize: 13, fontWeight: '700' },
});
