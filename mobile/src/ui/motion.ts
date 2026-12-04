/** Reduce-motion preference, so navigators and loaders can skip animation when the phone asks for it. */
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { Motion } from '../theme/tokens';

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then(v => live && setReduce(!!v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', v => setReduce(!!v));
    return () => {
      live = false;
      sub?.remove?.();
    };
  }, []);
  return reduce;
}

/** Stack options shared by every navigator: slide from the right in 250 ms, or no animation with reduce motion. */
export function useStackScreenOptions() {
  const reduce = useReduceMotion();
  return {
    headerShown: false,
    animation: reduce ? ('none' as const) : ('slide_from_right' as const),
    animationDuration: Motion.screen,
    gestureEnabled: true,
    fullScreenGestureEnabled: true,
  };
}
