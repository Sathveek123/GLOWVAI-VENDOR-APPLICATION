/**
 * Order extras from the vendor portal API:
 *  - GiveBackCard: "Cannot fulfil" for an accepted or packed order (POST /orders/{id}/cancel), with a
 *    reason, a confirm step and a guard against double taps. The customer's order is not cancelled:
 *    GlowVai offers it to another store.
 * File: mobile/src/features/orders/PortalExtras.tsx
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, Spacing } from '../../theme/tokens';
import { FontFamily } from '../../theme/typography';
import useVendorStore from '../../store/useVendorStore';
import { friendlyError } from '../../services/vendorApi/http';
import { DECLINE_NOTE_MAX, DECLINE_REASONS, ordersApi, type DeclineReason } from '../../services/vendorApi/orders';
import { canGiveBack, giveBackError } from '../../services/vendorApi/vendorGapRules';
import { refreshOrdersNow } from './sync';
import { Banner, Card, PrimaryButton, SecondaryButton, orderText as ui } from '../../ui/orderKit';

export function GiveBackCard({ orderId, status }: { orderId: string; status: string }) {
  const router = useRouter();
  const removeOrders = useVendorStore(st => st.removeOrders);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<DeclineReason | null>(null);
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inflight = useRef(false);

  if (!canGiveBack(status)) return null;

  const problem = giveBackError(reason, note);

  const send = async () => {
    if (inflight.current || !reason || problem) return;
    inflight.current = true;
    setBusy(true);
    setError('');
    try {
      await ordersApi.giveBack(orderId, reason, note);
      removeOrders([orderId]);
      void refreshOrdersNow();
      router.replace('/(vendor)/orders' as never);
    } catch (err) {
      setError(friendlyError(err));
      setConfirming(false);
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <SecondaryButton
        label="Cannot fulfil this order"
        icon="return-up-back-outline"
        danger
        onPress={() => setOpen(true)}
        accessibilityLabel="Cannot fulfil this order. Give it back to GlowVai"
      />
    );
  }

  return (
    <Card style={{ gap: Spacing.sm }}>
      <Text style={ui.sectionTitle}>Why can you not fulfil this order?</Text>
      <Text style={ui.muted}>GlowVai will offer it to another store and your reserved stock goes back on the shelf. The customer's order is not cancelled.</Text>
      {DECLINE_REASONS.map(r => (
        <Pressable
          key={r.code}
          onPress={() => {
            setReason(r.code);
            setConfirming(false);
            setError('');
          }}
          disabled={busy}
          accessibilityRole="radio"
          accessibilityState={{ checked: reason === r.code, disabled: busy }}
          style={[s.reason, reason === r.code && s.reasonOn]}
        >
          <Ionicons name={reason === r.code ? 'radio-button-on' : 'radio-button-off'} size={20} color={reason === r.code ? Colors.primary : Colors.textMuted} />
          <Text style={s.reasonText}>{r.label}</Text>
        </Pressable>
      ))}
      {reason === 'OTHER' ? (
        <TextInput
          value={note}
          onChangeText={t => setNote(t.slice(0, DECLINE_NOTE_MAX))}
          placeholder="Tell us briefly what happened"
          placeholderTextColor={Colors.textSubtle}
          accessibilityLabel="Note for the other reason"
          maxLength={DECLINE_NOTE_MAX}
          style={s.note}
        />
      ) : null}
      {error ? <Banner tone="danger" message={error} /> : null}
      {confirming ? (
        <Banner tone="warning" title="Give this order back?" message="This cannot be undone. Make sure you really cannot fulfil it." />
      ) : null}
      <View style={s.actions}>
        <SecondaryButton
          label={confirming ? 'Go back' : 'Close'}
          disabled={busy}
          onPress={() => (confirming ? setConfirming(false) : setOpen(false))}
          style={{ flex: 1 }}
        />
        <PrimaryButton
          label={confirming ? 'Yes, give it back' : 'Continue'}
          busy={busy}
          disabled={!!problem}
          onPress={() => (confirming ? void send() : setConfirming(true))}
          style={{ flex: 1 }}
        />
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  reason: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48, paddingHorizontal: Spacing.md, borderRadius: 10, borderWidth: 1, borderColor: Colors.border },
  reasonOn: { borderColor: Colors.primaryBorder, backgroundColor: Colors.primaryLight },
  reasonText: { fontFamily: FontFamily.medium, fontSize: 15, color: Colors.textPrimary },
  note: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.card,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
});
