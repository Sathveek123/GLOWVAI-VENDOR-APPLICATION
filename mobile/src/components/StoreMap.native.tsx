/**
 * 16:9 rounded map card with ONE store pin (teal circle, white storefront icon, same pin family as the rider and
 * customer apps). If tiles do not load in 7 s it shows a calm note; "Open in Maps" on the screen still works.
 * File: mobile/src/components/StoreMap.native.tsx
 */
import { Ionicons } from '@expo/vector-icons';
import React, { Component, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { storeMapRegion } from '../features/profile/storeSettings';
import { Colors } from '../theme/tokens';
import type { StoreMapProps } from './StoreMap';

const SLOW_MS = 7000;
const TRACK_MS = 900;

class Boundary extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <View style={[s.box, s.center]}>
        <Text style={s.t}>The map is not available. You can still tap Open in Maps.</Text>
      </View>
    ) : (
      this.props.children
    );
  }
}

export default function StoreMap({ coordinates, label = 'Your store' }: StoreMapProps) {
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [track, setTrack] = useState(true);

  useEffect(() => {
    if (ready) return setSlow(false);
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [ready]);

  // The custom pin is redrawn only until it has rendered once (cheaper on Android).
  useEffect(() => {
    setTrack(true);
    const t = setTimeout(() => setTrack(false), TRACK_MS);
    return () => clearTimeout(t);
  }, [coordinates.latitude, coordinates.longitude]);

  return (
    <Boundary>
      <View style={s.box} accessibilityLabel="Map showing your store position">
        <MapView
          style={StyleSheet.absoluteFill}
          provider={PROVIDER_GOOGLE}
          region={storeMapRegion(coordinates)}
          toolbarEnabled={false}
          rotateEnabled={false}
          onMapReady={() => setReady(true)}
          onMapLoaded={() => setReady(true)}
        >
          <Marker coordinate={coordinates} title={label} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={track}>
            <View style={s.pin}>
              <Ionicons name="storefront" size={18} color={Colors.background} />
            </View>
          </Marker>
        </MapView>
        {!ready ? (
          <View style={[StyleSheet.absoluteFill, s.center, { backgroundColor: Colors.primaryLight }]} pointerEvents="none">
            <Ionicons name="map-outline" size={28} color={Colors.primary} />
            <Text style={s.t}>{slow ? 'Map is slow to load, you can still tap Open in Maps' : 'Loading the map'}</Text>
          </View>
        ) : null}
      </View>
    </Boundary>
  );
}

const s = StyleSheet.create({
  pin: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: Colors.background, backgroundColor: Colors.storePin },
  box: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, overflow: 'hidden', backgroundColor: Colors.primaryLight, borderWidth: 1, borderColor: Colors.border },
  center: { alignItems: 'center', justifyContent: 'center', padding: 16, gap: 4 },
  t: { fontSize: 13, color: Colors.infoText, textAlign: 'center', lineHeight: 18 },
});
