/**
 * Accept and Decline for an offer. Decline opens a bottom sheet with the five reasons as selectable rows
 * and a "Confirm decline" button. Used on the Orders card and on the offer detail bar.
 * File: mobile/src/features/orders/OfferActions.tsx
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, Spacing } from '../../theme/tokens';
import { FontFamily } from '../../theme/typography';
import type { Order } from '../../store/useVendorStore';
import { DECLINE_NOTE_MAX, DECLINE_REASONS, type DeclineReason } from '../../services/vendorApi/orders';
import { Button } from '../../ui';
import { Banner } from '../../ui/orderKit';
import { Sheet } from '../catalog/ui';
import { useOfferActions, type OfferPhase } from './useOfferActions';

const FINISHED_COPY: Partial<Record<OfferPhase, { tone: 'info' | 'warning' | 'success'; title: string; body: string }>> = {
  accepted: { tone: 'success', title: 'Order accepted', body: 'The stock for it is now held. Pack the items next.' },
  declined: { tone: 'warning', title: 'Offer declined', body: 'GlowVai will offer it to another store.' },
  taken: { tone: 'warning', title: 'Another store accepted first', body: 'Nothing to do here.' },
  cancelled: { tone: 'warning', title: 'This order was cancelled', body: 'Nothing to do here.' },
  gone: { tone: 'warning', title: 'This offer is no longer available', body: 'It is no longer offered to your store.' },
};

export function DeclineSheet({
  visible,
  busy,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: DeclineReason, note: string) => void;
}) {
  const [reason, setReason] = useState<DeclineReason | null>(null);
  const [note, setNote] = useState('');
  const needNote = reason === 'OTHER';
  const ok = !!reason && (!needNote || note.trim().length > 0);
  return (
    <Sheet
      visible={visible}
      title="Why are you declining?"
      onClose={busy ? () => {} : onClose}
      footer={
        <Button
          label="Confirm decline"
          variant="destructive"
          loading={busy}
          disabled={!ok}
          onPress={() => reason && onConfirm(reason, note.trim())}
        />
      }
    >
      <View style={s.list} accessibilityRole="radiogroup">
        {DECLINE_REASONS.map(r => {
          const on = reason === r.code;
          return (
            <Pressable
              key={r.code}
              onPress={() => setReason(r.code)}
              disabled={busy}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: busy }}
              style={[s.row, on && s.rowOn]}
            >
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? Colors.primary : Colors.textMuted} />
              <Text style={[s.rowText, on && { color: Colors.primary }]}>{r.label}</Text>
            </Pressable>
          );
        })}
        {needNote ? (
          <View style={{ gap: 4 }}>
            <TextInput
              value={note}
              onChangeText={t => setNote(t.slice(0, DECLINE_NOTE_MAX))}
              placeholder="Tell GlowVai the reason"
              placeholderTextColor={Colors.textSubtle}
              multiline
              editable={!busy}
              accessibilityLabel="Reason for declining, required"
              style={s.note}
            />
            <Text style={s.counter}>{note.length}/{DECLINE_NOTE_MAX}</Text>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}

export default function OfferActions({
  order,
  compact,
  onInteract,
  onDeclined,
  onNavigate,
}: {
  order: Order;
  /** 44 px buttons inside a list card; 52 px on the detail bar. */
  compact?: boolean;
  onInteract?: () => void;
  onDeclined?: () => void;
  /** Called just before leaving for the pack screen (an alert sheet closes itself). */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const { phase, error, missing, accept, decline } = useOfferActions(order, onInteract);
  const [sheet, setSheet] = useState(false);
  const busy = phase === 'accepting' || phase === 'declining';
  const finished = FINISHED_COPY[phase];

  const confirm = async (reason: DeclineReason, note: string) => {
    const done = await decline(reason, note);
    setSheet(false);
    if (done) onDeclined?.();
  };

  if (finished && phase !== 'accepted') {
    return <Banner tone={finished.tone} title={finished.title} message={finished.body} />;
  }
  if (phase === 'accepted') {
    return (
      <View style={s.stack}>
        <Banner tone="success" title={finished!.title} message={finished!.body} />
        <Button
          label="Start packing"
          icon="basket-outline"
          compact={compact}
          onPress={() => { onNavigate?.(); router.push({ pathname: '/(vendor)/pack-order', params: { orderId: order.orderId } } as never); }}
        />
      </View>
    );
  }

  return (
    <View style={s.stack}>
      {error ? <Banner tone={missing.length ? 'warning' : 'danger'} message={error} /> : null}
      {missing.map(m => (
        <Text key={m.productId || m.title} style={s.missing}>{m.title}: need {m.need}, you have {m.have}</Text>
      ))}
      <View style={s.actions}>
        <Button label="Decline" variant="secondary" compact={compact} disabled={busy} onPress={() => setSheet(true)} style={{ flex: 1 }} />
        <Button
          label="Accept"
          compact={compact}
          loading={phase === 'accepting'}
          onPress={accept}
          accessibilityLabel={`Accept order ${order.reference}`}
          style={{ flex: 1.4 }}
        />
      </View>
      <DeclineSheet visible={sheet} busy={phase === 'declining'} onClose={() => setSheet(false)} onConfirm={confirm} />
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: Spacing.sm },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  missing: { fontFamily: FontFamily.medium, fontSize: 13, lineHeight: 18, color: Colors.textPrimary },
  list: { gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 52, paddingHorizontal: Spacing.md, borderRadius: 12, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.card },
  rowOn: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  rowText: { flex: 1, fontFamily: FontFamily.medium, fontSize: 15, lineHeight: 20, color: Colors.textPrimary },
  note: { minHeight: 72, borderWidth: 1, borderColor: Colors.inputBorder, borderRadius: 12, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, fontFamily: FontFamily.regular, fontSize: 15, color: Colors.textPrimary, textAlignVertical: 'top' },
  counter: { alignSelf: 'flex-end', fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textMuted },
});
