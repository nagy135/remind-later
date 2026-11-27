import { useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { color } from './theme';

const revealWidth = 96;

export function SwipeToSettle({ children, onSettle }: {
  children: ReactNode;
  onSettle: () => Promise<boolean>;
}) {
  const [armed, setArmed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [translate] = useState(() => new Animated.Value(0));
  const width = useRef(0);
  const offset = useRef(0);
  const settling = useRef(false);
  const action = useRef(onSettle);
  action.current = onSettle;

  function snap(distance: number) {
    offset.current = distance;
    setRevealed(distance > 0);
    setArmed(false);
    Animated.timing(translate, {
      toValue: -distance, duration: 140, useNativeDriver: true,
    }).start();
  }

  function settle() {
    if (settling.current) return;
    settling.current = true;
    setArmed(true);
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
      setArmed(distance > width.current / 2);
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
        <Pressable accessibilityRole="button" accessibilityLabel="Settle reminder"
          importantForAccessibility={revealed ? 'yes' : 'no-hide-descendants'}
          disabled={!revealed} onPress={settle} style={styles.action}>
          <View style={[styles.check, armed && styles.armed]}>
            <Check size={19} color={armed ? color.white : color.brand} strokeWidth={2.5} />
          </View>
          <Text style={styles.label}>Settle</Text>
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
  check: { width: 29, height: 29, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  armed: { backgroundColor: color.brand },
  label: { color: color.brand, fontSize: 13, fontWeight: '700' },
});
