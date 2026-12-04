/**
 * Ready for pickup. With an order id: the pickup code card (huge mono code, Copy, "Show this to the rider"),
 * the parcel reference, a dispatch status card driven by dispatch.state, and a handover checklist.
 * Without one (or below it): the real packed orders waiting at the store, as cards.
 * Nothing here changes an order: GlowVai assigns the rider and records the pickup.
 * File: mobile/app/(vendor)/ready-pickup.tsx
 */
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, Spacing } from '../../src/theme/tokens';
import type { Order } from '../../src/store/useVendorStore';
import ScreenShell from '../../src/components/ScreenShell';
import { SyncNotice, refreshOrdersNow, useOrdersDemand, useOrdersSync } from '../../src/features/orders';
import OrderCard from '../../src/features/orders/OrderCard';
import { DispatchCard, HandoverChecklist, PickupCodeCard, orderHeader } from '../../src/features/orders/OrderParts';
import { orderStateKey, tabOf } from '../../src/features/orders/stateStyle';
import { SectionTitle, SkeletonCards } from '../../src/ui';
import { Banner, StateView } from '../../src/ui/orderKit';

export default function ReadyForPickupScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  useOrdersDemand();
  const sync = useOrdersSync();
  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.title = 'Ready for pickup | GlowVai Vendor';
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const waiting = useMemo(
    () => sync.orders.filter(o => tabOf(o) === 'packed' && o.orderId !== orderId).sort((a, b) => (a.packedAt || a.placedAt) - (b.packedAt || b.placedAt)),
    [sync.orders, orderId],
  );
  const focus = orderId ? sync.orders.find(o => o.orderId === orderId) : undefined;
  const focusKey = focus ? orderStateKey(focus) : null;
  const focusPacked = !!focus && tabOf(focus) === 'packed';

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshOrdersNow();
    setRefreshing(false);
  };
  const open = (o: Order) => router.push({ pathname: '/(vendor)/order-detail', params: { orderId: o.orderId } } as never);
  const code = (o: Order) => router.replace({ pathname: '/(vendor)/ready-pickup', params: { orderId: o.orderId } } as never);

  const top = (
    <View style={s.stack}>
      <SyncNotice />
      {focus && (focusKey === 'OUT_FOR_DELIVERY' || focusKey === 'DELIVERED') ? (
        <Banner tone="success" message={`Order ${focus.reference} is with the rider. Nothing more to do.`} />
      ) : null}
      {focus && focusKey === 'CANCELLED' ? (
        <Banner tone="danger" title={`Order ${focus.reference} was cancelled`} message="Do not hand it over. Put the items back on the shelf." />
      ) : null}
      {focus && focusPacked ? (
        <>
          {focus.status === 'READY_FOR_PICKUP' ? <PickupCodeCard order={focus} /> : (
            <Banner tone="info" title="Not ready for pickup yet" message="The pickup code appears once GlowVai marks this order ready for the rider." />
          )}
          <DispatchCard order={focus} />
          <HandoverChecklist />
        </>
      ) : null}
      {waiting.length > 0 || !sync.hasLoaded ? <SectionTitle title={focusPacked ? 'Other packed orders' : 'Packed orders waiting'} /> : null}
    </View>
  );

  const empty = () => {
    if (!sync.hasLoaded && sync.state === 'error') return <StateView kind="error" title="We could not load your orders" message={sync.error || undefined} actionLabel="Retry" onAction={sync.retry} />;
    if (!sync.hasLoaded) return <SkeletonCards count={2} />;
    if (focusPacked) return null;
    return <StateView kind="empty" icon="cube-outline" title="No packed orders waiting" message="Orders you mark as packed wait here until a GlowVai rider picks them up." />;
  };

  return (
    <ScreenShell
      header={focus ? orderHeader(focus, 'Ready for pickup') : { title: 'Ready for pickup', subtitle: sync.hasLoaded ? `${waiting.length} waiting` : undefined, showBack: true }}
      scroll={false}
      backgroundColor={Colors.surface}
    >
      <FlatList
        data={waiting}
        keyExtractor={o => o.orderId}
        renderItem={({ item }) => <OrderCard order={item} now={now} onOpen={open} onPack={open} onShowCode={code} />}
        ListHeaderComponent={top}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={Sep}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} colors={[Colors.primary]} />}
        showsVerticalScrollIndicator={false}
      />
    </ScreenShell>
  );
}

const Sep = () => <View style={{ height: Spacing.md }} />;

const s = StyleSheet.create({
  list: { padding: Spacing.lg, paddingBottom: Spacing.xxl, flexGrow: 1 },
  stack: { gap: Spacing.md, marginBottom: Spacing.md },
});
