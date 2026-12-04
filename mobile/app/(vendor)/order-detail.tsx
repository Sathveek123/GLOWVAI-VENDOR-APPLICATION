/**
 * Order detail, one layout per state (all use the shared ScreenShell + AppHeader with the state chip):
 *  - Offer: countdown bar, items with stock checks, customer area, payment, estimated earnings,
 *    sticky Accept (52 px) and Decline (opens a bottom sheet with the reasons).
 *  - Preparing: five-step progress, items, substitution preference, sticky "Pack this order".
 *  - Packed / Ready / Rider assigned: dispatch status, progress, items, sticky "Show pickup code".
 *  - Out for delivery / Delivered / Cancelled: read-only timeline, rider first name, totals, completion time.
 * Vendors never mark an order delivered or out for delivery: GlowVai does. No phone, address or location, ever.
 * File: mobile/app/(vendor)/order-detail.tsx
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, Spacing } from '../../src/theme/tokens';
import { FontFamily } from '../../src/theme/typography';
import type { Order } from '../../src/store/useVendorStore';
import ScreenShell from '../../src/components/ScreenShell';
import { Button, Card } from '../../src/ui';
import { Banner, CountdownBar, FiveStepProgress, KeyValueRow, PaymentChip, StateView, VerticalTimeline, orderText } from '../../src/ui/orderKit';
import { SyncNotice, formatDayTime, stockCoverage, useOrder } from '../../src/features/orders';
import { useInventory } from '../../src/features/catalog/inventory';
import { inventoryKey } from '../../src/services/vendorApi/inventory';
import OfferActions from '../../src/features/orders/OfferActions';
import { DispatchCard, ItemsCard, orderHeader } from '../../src/features/orders/OrderParts';
import { GiveBackCard } from '../../src/features/orders/PortalExtras';
import { SubstitutionCard } from '../../src/features/orders/OrderExtras';
import {
  buildTimeline,
  customerAreaLine,
  earningsView,
  formatRupees,
  orderStateKey,
  orderStateStyle,
  progressFive,
  resolvedStamps,
} from '../../src/features/orders/stateStyle';

export default function OrderDetailScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { order: live, state, error, retry } = useOrder(orderId);
  const { inventory, status: invStatus } = useInventory();
  // Keep the last copy so an offer that another store took still explains itself instead of vanishing.
  const last = useRef<Order | undefined>(undefined);
  if (live) last.current = live;
  const order = live ?? last.current;

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.title = `Order ${order?.reference || orderId || ''} | GlowVai Vendor`;
  }, [orderId, order?.reference]);

  const plain = { title: 'Order', showBack: true };
  if (!order && state === 'loading') {
    return <ScreenShell header={plain} scroll={false} backgroundColor={Colors.surface}><StateView kind="loading" title="Loading order" /></ScreenShell>;
  }
  if (!order && state === 'error') {
    return (
      <ScreenShell header={plain} scroll={false} backgroundColor={Colors.surface}>
        <StateView kind="error" title="We could not load this order" message={error} actionLabel="Retry" onAction={retry} />
      </ScreenShell>
    );
  }
  if (!order) {
    return (
      <ScreenShell header={plain} scroll={false} backgroundColor={Colors.surface}>
        <StateView kind="empty" icon="search-outline" title="Order not found" message="It is no longer offered to your store, or the link is out of date." actionLabel="Back to orders" onAction={() => router.replace('/(vendor)/orders')} />
      </ScreenShell>
    );
  }

  const key = orderStateKey(order);
  const st = orderStateStyle(order);
  const area = customerAreaLine(order);
  const toOrders = (tab: string) => router.replace({ pathname: '/(vendor)/orders', params: { tab } } as never);

  // ── Offer ──
  if (key === 'OFFER') {
    const cover = stockCoverage(order, inventory, invStatus.hasLoaded);
    const check = (it: Order['items'][number]) => {
      if (cover.kind === 'unknown') return 'unknown' as const;
      const rec = inventory[inventoryKey(it.productId, it.variantId ?? null)];
      return rec && rec.isAvailable && rec.stock >= it.quantity ? ('ok' as const) : ('short' as const);
    };
    const earn = earningsView(order);
    return (
      <ScreenShell
        header={orderHeader(order, 'New offer')}
        backgroundColor={Colors.surface}
        contentContainerStyle={s.scroll}
        stickyFooter={<OfferActions order={order} onDeclined={() => toOrders('offers')} />}
      >
        <View style={s.stack}>
          <SyncNotice />
          <Card style={s.gap}>
            <CountdownBar expiresAt={order.offerExpiresAt} startAt={order.placedAt} />
            <KeyValueRow label="Placed" value={formatDayTime(order.placedAt)} />
          </Card>
          <ItemsCard order={order} title="Items to pack" check={check} />
          {cover.kind === 'short' ? (
            <Banner tone="warning" title="Some items are short in your stock" message="You can still accept: GlowVai checks again. Update stock in Inventory if it is wrong." />
          ) : null}
          <Card style={s.gap}>
            <Text style={orderText.sectionTitle}>Delivery and payment</Text>
            <KeyValueRow label="Customer area" value={area || 'Not shared'} />
            <View style={s.payRow}><Text style={s.payLabel}>Payment</Text><PaymentChip method={order.paymentMethod} />{order.paymentMethod ? null : <Text style={orderText.muted}>Not shared</Text>}</View>
          </Card>
          <Card style={s.gap}>
            <KeyValueRow label={earn.label} value={earn.value} strong color={earn.isNet ? Colors.successText : undefined} />
            <Text style={orderText.muted}>{earn.note}</Text>
          </Card>
          <Privacy />
        </View>
      </ScreenShell>
    );
  }

  const footer =
    key === 'PREPARING' ? (
      <Button label="Pack this order" icon="basket-outline" onPress={() => router.push({ pathname: '/(vendor)/pack-order', params: { orderId: order.orderId } } as never)} />
    ) : key === 'PACKED' || key === 'READY' || key === 'RIDER_ASSIGNED' ? (
      <Button label={key === 'PACKED' ? 'Ready for pickup' : 'Show pickup code'} icon={key === 'PACKED' ? 'checkmark-done-outline' : 'keypad-outline'} onPress={() => router.push({ pathname: '/(vendor)/ready-pickup', params: { orderId: order.orderId } } as never)} />
    ) : undefined;

  const closed = key === 'OUT_FOR_DELIVERY' || key === 'DELIVERED' || key === 'CANCELLED';
  const stamps = resolvedStamps(order);
  const doneAt = key === 'DELIVERED' ? stamps.delivered : key === 'CANCELLED' ? stamps.cancelled : null;
  const earn = earningsView(order);

  return (
    <ScreenShell header={orderHeader(order, 'Order')} backgroundColor={Colors.surface} contentContainerStyle={s.scroll} stickyFooter={footer}>
      <View style={s.stack}>
        <SyncNotice />

        {key === 'CANCELLED' ? (
          <Banner tone="danger" title="This order was cancelled" message={`${order.cancellationReason ? `${order.cancellationReason}. ` : ''}Do not hand it over. Put any picked items back on the shelf.`} />
        ) : null}
        {key === 'OUT_FOR_DELIVERY' ? <Banner tone="info" message="The rider has this order. Nothing more to do." /> : null}
        {key === 'DELIVERED' ? <Banner tone="success" message="Delivered. Nothing more to do." /> : null}
        {key === 'UPDATING' ? <Banner tone="info" message="GlowVai is updating this order. Check again in a moment." /> : null}
        {key === 'PACKED' || key === 'READY' || key === 'RIDER_ASSIGNED' ? <DispatchCard order={order} /> : null}

        {key === 'PREPARING' || key === 'PACKED' || key === 'READY' || key === 'RIDER_ASSIGNED' ? (
          <Card><FiveStepProgress steps={progressFive(order)} color={st.color} /></Card>
        ) : null}

        <Card style={s.gap}>
          <KeyValueRow label="Order" value={order.reference} strong />
          {order.customerFirstName ? <KeyValueRow label="Customer" value={order.customerFirstName} /> : null}
          {area ? <KeyValueRow label="Area" value={area} /> : null}
          {order.rider?.firstName ? <KeyValueRow label="Rider" value={[order.rider.firstName, order.rider.vehicle].filter(Boolean).join(' · ')} /> : null}
          <View style={s.payRow}><Text style={s.payLabel}>Payment</Text><PaymentChip method={order.paymentMethod} />{order.paymentMethod ? null : <Text style={orderText.muted}>Not shared</Text>}</View>
          {doneAt ? <KeyValueRow label={key === 'DELIVERED' ? 'Completed' : 'Cancelled at'} value={formatDayTime(doneAt)} /> : null}
        </Card>

        {closed ? (
          <Card style={s.gap}>
            <Text style={orderText.sectionTitle}>Order timeline</Text>
            <VerticalTimeline steps={buildTimeline(order)} />
          </Card>
        ) : null}

        {key === 'PREPARING' ? <SubstitutionCard preference={order.substitutionPreference} /> : null}
        <ItemsCard order={order} />
        {closed ? (
          <Card style={s.gap}>
            <KeyValueRow label="Items value" value={formatRupees(order.itemsValue)} />
            <KeyValueRow label={earn.label} value={earn.value} strong color={earn.isNet ? Colors.successText : undefined} />
          </Card>
        ) : null}

        {key === 'PREPARING' || key === 'PACKED' || key === 'READY' ? <GiveBackCard orderId={order.orderId} status={order.status} /> : null}
        <Privacy />
      </View>
    </ScreenShell>
  );
}

function Privacy() {
  return (
    <View style={s.privacy}>
      <Ionicons name="lock-closed-outline" size={14} color={Colors.textMuted} />
      <Text style={[orderText.muted, { flex: 1 }]}>GlowVai keeps the customer phone and address private. Its rider handles delivery.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xl },
  stack: { gap: Spacing.md },
  gap: { gap: Spacing.sm },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 36 },
  payLabel: { flex: 1, fontFamily: FontFamily.regular, fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
});
