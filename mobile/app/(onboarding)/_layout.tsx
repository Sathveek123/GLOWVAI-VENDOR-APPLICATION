import { Stack } from 'expo-router';
import { Colors } from '../../src/theme/tokens';
import { useStackScreenOptions } from '../../src/ui/motion';

export default function OnboardingLayout() {
  const options = useStackScreenOptions();
  return (
    <Stack screenOptions={{ ...options, contentStyle: { backgroundColor: Colors.canvas } }}>
      <Stack.Screen name="step-a" />
      <Stack.Screen name="step-b" />
      <Stack.Screen name="step-c" />
      <Stack.Screen name="step-d" />
      {/* The status screen is a fresh start: no swipe back into the form steps. */}
      <Stack.Screen name="pending" options={{ gestureEnabled: false, animation: 'fade' }} />
    </Stack>
  );
}
