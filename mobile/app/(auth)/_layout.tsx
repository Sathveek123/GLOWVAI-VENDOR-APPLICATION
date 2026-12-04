import { Stack } from 'expo-router';
import { Colors } from '../../src/theme/tokens';
import { useStackScreenOptions } from '../../src/ui/motion';

export default function AuthLayout() {
  const options = useStackScreenOptions();
  return (
    <Stack screenOptions={{ ...options, contentStyle: { backgroundColor: Colors.canvas } }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="verify-email" options={{ gestureEnabled: false }} />
      <Stack.Screen name="otp" />
    </Stack>
  );
}
