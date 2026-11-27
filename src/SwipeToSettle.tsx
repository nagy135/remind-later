import { useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { color } from './theme';

const revealWidth = 96;
const circumference = 2 * Math.PI * 14;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const confirmationGreen = '#138451';

export function SwipeToSettle({ children, onSettle, restore }: {
  children: ReactNode;
  onSettle: () => Promise<boolean>;
  restore: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [translate] = useState(() => new Animated.Value(0));
  const [trace] = useState(() => new Animated.Value(circumference));
  const [scale] = useState(() => new Animated.Value(1));
  const isArmed = useRef(false);
  const confirming = useRef(false);
  const width = useRef(0);
  const offset = useRef(0);
  const settling = useRef(false);
  const action = useRef(onSettle);
  action.current = onSettle;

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
      if (settling.current) finishSwipe();
    });
  }

  function snap(distance: number) {
    offset.current = distance;
    setRevealed(distance > 0);
    animateConfirmation(false);
    Animated.timing(translate, {
      toValue: -distance, duration: 140, useNativeDriver: true,
    }).start();
  }

  function settle() {
    if (settling.current) return;
    settling.current = true;
    animateConfirmation(true);
    if (!confirming.current) finishSwipe();
  }

  function finishSwipe() {
    Animated.timing(translate, {
      toValue: -width.current, duration: 140, useNativeDriver: true,
    }).start(async ({ finished }) => {
      if (!finished || !await action.current()) {
        settling.current = false;
        snap(0);
      }
    });
  }

  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      !settling.current && width.current > 0 && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4 &&
      (dx < 0 || offset.current > 0),
    onPanResponderMove: (_, { dx }) => {
      const distance = Math.min(width.current, Math.max(0, offset.current - dx));
      translate.setValue(-distance);
      animateConfirmation(distance > width.current / 2);
    },
    onPanResponderRelease: (_, { dx }) => {
      const distance = offset.current - dx;
      if (distance > width.current / 2) settle();
      else snap(distance >= revealWidth / 2 ? Math.min(revealWidth, width.current / 2) : 0);
    },
    onPanResponderTerminate: () => snap(offset.current),
  }));

  return (
    <View style={styles.container} onLayout={event => { width.current = event.nativeEvent.layout.width; }} {...pan.panHandlers}>
      <View pointerEvents={revealed ? 'auto' : 'none'}
        importantForAccessibility={revealed ? 'auto' : 'no-hide-descendants'} style={styles.underlay}>
        <Pressable accessibilityRole="button" accessibilityLabel={restore ? 'Restore reminder' : 'Settle reminder'}
          importantForAccessibility={revealed ? 'yes' : 'no-hide-descendants'}
          disabled={!revealed} onPress={settle} style={styles.action}>
          <Animated.View style={[styles.check, { transform: [{ scale }] }]}>
            <View pointerEvents="none" style={styles.ring}>
              <Svg width={32} height={32} viewBox="0 0 32 32">
                <AnimatedCircle cx={16} cy={16} r={14} fill="none" stroke={confirmationGreen}
                  strokeWidth={2} strokeLinecap="round" rotation={-90} origin="16,16"
                  strokeDasharray={[circumference, circumference]} strokeDashoffset={trace} />
              </Svg>
            </View>
            <Check size={19} color={armed ? confirmationGreen : color.brand} strokeWidth={2.5} />
          </Animated.View>
          <Text style={styles.label}>{restore ? 'Restore' : 'Settle'}</Text>
        </Pressable>
      </View>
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
  action: { width: revealWidth, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  check: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  ring: { ...StyleSheet.absoluteFillObject },
  label: { color: color.brand, fontSize: 13, fontWeight: '700' },
});
