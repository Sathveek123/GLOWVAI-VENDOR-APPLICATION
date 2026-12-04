/**
 * Non-native fallback (web export): react-native-maps is not available, so show nothing and let "Open in Maps" do the work.
 * File: mobile/src/components/StoreMap.tsx
 */
import type { Coordinates } from '../features/profile/storeSettings';

export interface StoreMapProps {
  coordinates: Coordinates;
  label?: string;
}

export default function StoreMap(_props: StoreMapProps) {
  return null;
}
