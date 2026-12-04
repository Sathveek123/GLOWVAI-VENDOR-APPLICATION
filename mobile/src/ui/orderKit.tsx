/**
 * The one set of components for the order flow: state chip, payment chip, countdown, thumbnails,
 * timeline, progress steps, banners, full-area states and the order text styles. It replaces the older
 * src/features/orders/ui.tsx. Buttons and cards are the shared ones from src/ui (index.tsx).
 *
 * Colours come from OrderStateStyle (src/features/orders/stateStyle.ts) and src/theme/tokens.ts only.
 */
import React, { memo, useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BorderRadii, Colors, Spacing } from '../theme/tokens';
import { FontFamily } from '../theme/typography';
import { Button, Card } from './index';
import {
  OrderStateStyles,
  offerTimer,
  type OrderStateKey,
  type OrderStateStyle,
  type ProgressStep,
  type TimelineStep,
} from '../features/orders/stateStyle';
import { formatDayTime } from '../features/orders/model';
import type { OrderItem, PaymentMethod } from '../store/useVendorStore';

export { Card, Button };
type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ── Buttons (thin wrappers over the shared Button, kept for the older call sites) ──
interface LegacyButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  tall?: boolean;
  icon?: IconName;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}
export function PrimaryButton({ busy, tall: _tall, ...rest }: LegacyButtonProps) {
  return <Button {...rest} loading={busy} variant="primary" />;
}
export function SecondaryButton({ busy, tall: _tall, danger, ...rest }: LegacyButtonProps & { danger?: boolean }) {
  return <Button {...rest} loading={busy} variant={danger ? 'destructive' : 'secondary'} />;
}

// ── Time ─────────────────────────────────────────────────────────────────────
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

// ── Chips ────────────────────────────────────────────────────────────────────
export const StateChip = memo(function StateChip({ state, compact }: { state: OrderStateKey | OrderStateStyle; compact?: boolean }) {
  const st = typeof state === 'string' ? OrderStateStyles[state] : state;
  const fg = st.solid ? Colors.textOnPrimary : st.text;
  return (
    <View
      style={[k.chip, compact && k.chipCompact, { backgroundColor: st.bg, borderColor: st.border }]}
      accessible
      accessibilityLabel={`Status: ${st.label}`}
    >
      <Ionicons name={st.icon as IconName} size={compact ? 12 : 14} color={fg} />
      <Text style={[k.chipText, { color: fg }]} numberOfLines={1}>{st.label}</Text>
    </View>
  );
});

export const PaymentChip = memo(function PaymentChip({ method }: { method?: PaymentMethod }) {
  if (!method) return null;
  const cod = method === 'COD';
  return (
    <View style={[k.chip, k.chipCompact, { backgroundColor: cod ? Colors.slateLight : Colors.successLight, borderColor: cod ? Colors.slateBorder : Colors.successBorder }]}>
      <Ionicons name={cod ? 'cash-outline' : 'card-outline'} size={12} color={cod ? Colors.slateText : Colors.successText} />
      <Text style={[k.chipText, { color: cod ? Colors.slateText : Colors.successText }]}>{cod ? 'COD' : 'Prepaid'}</Text>
    </View>
  );
});

/** Small countdown chip. Blue, then red in the last 30 seconds and when overdue. Renders nothing without a deadline. */
export function CountdownChip({ expiresAt, startAt }: { expiresAt?: number; startAt?: number }) {
  const now = useNow(1000);
  const t = offerTimer(expiresAt, now, startAt);
  if (!t) return null;
  const red = t.tone !== 'normal';
  return (
    <View
      style={[k.chip, k.chipCompact, { backgroundColor: red ? Colors.dangerLight : Colors.primaryLight, borderColor: red ? Colors.dangerBorder : Colors.primaryBorder }]}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={t.tone === 'overdue' ? 'Offer overdue' : `${t.text} left to answer`}
    >
      <Ionicons name="time-outline" size={12} color={red ? Colors.dangerText : Colors.primary} />
      <Text style={[k.chipText, k.tabular, { color: red ? Colors.dangerText : Colors.primary }]}>{t.tone === 'overdue' ? 'Overdue' : t.text}</Text>
    </View>
  );
}

/** Progress bar under the offer header: drains as the answer window closes. */
export function CountdownBar({ expiresAt, startAt }: { expiresAt?: number; startAt?: number }) {
  const now = useNow(1000);
  const t = offerTimer(expiresAt, now, startAt);
  if (!t) return null;
  return (
    <View style={{ gap: 6 }}>
      <View style={k.barRow}>
        <Text style={k.barLabel}>{t.tone === 'overdue' ? 'Overdue. You can still accept until another store takes it.' : 'Time left to answer'}</Text>
        {t.tone !== 'overdue' ? <Text style={[k.barTime, k.tabular, { color: t.color }]}>{t.text}</Text> : null}
      </View>
      <View style={k.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(t.fraction * 100) }}>
        <View style={[k.fill, { width: `${Math.round(t.fraction * 100)}%`, backgroundColor: t.color }]} />
      </View>
    </View>
  );
}

// ── Thumbnails ───────────────────────────────────────────────────────────────
export function Thumb({ uri, size = 44 }: { uri?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={[k.thumb, { width: size, height: size }]}>
      {uri && !failed ? (
        <Image source={{ uri }} style={k.thumbImg} resizeMode="contain" onError={() => setFailed(true)} accessibilityIgnoresInvertColors />
      ) : (
        <Ionicons name="cube-outline" size={Math.round(size * 0.42)} color={Colors.textMuted} />
      )}
    </View>
  );
}

/** Up to `max` thumbnails then a "+n" tile. */
export const ThumbStrip = memo(function ThumbStrip({ items, max = 3 }: { items: OrderItem[]; max?: number }) {
  const shown = items.slice(0, max);
  const more = items.length - shown.length;
  return (
    <View style={k.strip}>
      {shown.map((it, i) => <Thumb key={`${it.productId}-${i}`} uri={it.imageUrl} size={44} />)}
      {more > 0 ? (
        <View style={[k.thumb, { width: 44, height: 44, backgroundColor: Colors.primaryLight, borderColor: Colors.primaryBorder }]}>
          <Text style={k.more}>+{more}</Text>
        </View>
      ) : null}
    </View>
  );
});

// ── Progress (5 steps) and timeline ─────────────────────────────────────────
function clockText(at: number | null): string {
  if (!at) return '';
  return new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase();
}

export function FiveStepProgress({ steps, color }: { steps: ProgressStep[]; color: string }) {
  const current = steps.filter(s => s.state === 'done').length;
  return (
    <View style={k.five} accessibilityRole="progressbar" accessibilityLabel={`Step ${Math.min(current + 1, steps.length)} of ${steps.length}`}>
      {steps.map((s, i) => {
        const done = s.state === 'done';
        const cur = s.state === 'current';
        return (
          <View key={s.key} style={k.fiveStep}>
            <View style={k.fiveMark}>
              <View style={[k.fiveLine, i === 0 && k.hidden, (done || cur) && { backgroundColor: color }]} />
              <View style={[k.fiveDot, done && { backgroundColor: color, borderColor: color }, cur && { borderColor: color, backgroundColor: Colors.card }]}>
                {done ? <Ionicons name="checkmark" size={13} color={Colors.textOnPrimary} /> : cur ? <View style={[k.fiveInner, { backgroundColor: color }]} /> : null}
              </View>
              <View style={[k.fiveLine, i === steps.length - 1 && k.hidden, done && { backgroundColor: color }]} />
            </View>
            <Text style={[k.fiveLabel, (done || cur) && { color: Colors.textPrimary }]} numberOfLines={1}>{s.label}</Text>
            <Text style={[k.fiveTime, k.tabular]} numberOfLines={1}>{done ? clockText(s.at) || 'Done' : ' '}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Read-only vertical timeline: coloured dots, label on the left, time on the right. */
export function VerticalTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <View>
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const pending = s.state === 'pending' || s.state === 'current';
        const time = s.state === 'pending' ? '' : s.state === 'current' ? 'Next' : s.at ? formatDayTime(s.at) : 'Time not recorded';
        return (
          <View key={s.key} style={k.tlRow} accessible accessibilityLabel={`${s.label}${time ? `, ${time}` : ''}`}>
            <View style={k.tlCol}>
              <View style={[k.tlDot, pending ? { backgroundColor: Colors.card, borderColor: s.state === 'current' ? s.color : Colors.slateBorder, borderWidth: 2 } : { backgroundColor: s.color, borderColor: s.color }]}>
                {s.state === 'failed' ? <Ionicons name="close" size={11} color={Colors.textOnPrimary} /> : null}
              </View>
              {!last ? <View style={[k.tlLine, { backgroundColor: s.state === 'done' ? s.color : Colors.border }]} /> : null}
            </View>
            <View style={k.tlBody}>
              <Text style={[k.tlLabel, pending && { color: s.state === 'current' ? Colors.textPrimary : Colors.textMuted }, s.state === 'failed' && { color: Colors.dangerText }]}>{s.label}</Text>
              {time ? <Text style={[k.tlTime, k.tabular, s.state === 'current' && { color: s.color }]}>{time}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

// ── Banner and full-area state ──────────────────────────────────────────────
export function Banner({
  tone,
  title,
  message,
  actionLabel,
  onAction,
}: {
  tone: 'danger' | 'warning' | 'info' | 'success';
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const map = {
    danger: { fg: Colors.dangerText, bg: Colors.dangerLight, border: Colors.dangerBorder, icon: 'alert-circle-outline' as IconName },
    warning: { fg: Colors.slateText, bg: Colors.slateLight, border: Colors.slateBorder, icon: 'warning-outline' as IconName },
    info: { fg: Colors.primary, bg: Colors.primaryLight, border: Colors.primaryBorder, icon: 'information-circle-outline' as IconName },
    success: { fg: Colors.successText, bg: Colors.successLight, border: Colors.successBorder, icon: 'checkmark-circle-outline' as IconName },
  }[tone];
  return (
    <View style={[k.banner, { backgroundColor: map.bg, borderColor: map.border }]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <Ionicons name={map.icon} size={20} color={map.fg} />
      <View style={{ flex: 1, minWidth: 0 }}>
        {title ? <Text style={k.bannerTitle}>{title}</Text> : null}
        <Text style={k.bannerText}>{message}</Text>
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="ghost" compact />
      ) : null}
    </View>
  );
}

export function StateView({
  kind,
  title,
  message,
  actionLabel,
  onAction,
  icon,
}: {
  kind: 'loading' | 'error' | 'empty';
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: IconName;
}) {
  return (
    <View style={k.state} accessibilityLiveRegion="polite">
      {kind === 'loading' ? (
        <ActivityIndicator color={Colors.primary} size="large" />
      ) : (
        <View style={[k.stateIcon, kind === 'error' && { backgroundColor: Colors.dangerLight }]}>
          <Ionicons name={icon || (kind === 'error' ? 'cloud-offline-outline' : 'file-tray-outline')} size={26} color={kind === 'error' ? Colors.danger : Colors.textMuted} />
        </View>
      )}
      <Text style={k.stateTitle}>{title}</Text>
      {message ? <Text style={k.stateMessage}>{message}</Text> : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={k.stateBtn} /> : null}
    </View>
  );
}

/** A label on the left and a right-aligned (tabular) value. */
export function KeyValueRow({ label, value, strong, color }: { label: string; value: string; strong?: boolean; color?: string }) {
  return (
    <View style={k.kv}>
      <Text style={[k.kvLabel, strong && k.kvStrong]}>{label}</Text>
      <Text style={[k.kvValue, k.tabular, strong && k.kvStrong, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

/** Text styles shared by every order screen (replaces the old `ui` export of features/orders/ui.tsx). */
export const orderText = StyleSheet.create({
  sectionTitle: { fontFamily: FontFamily.bold, fontSize: 16, lineHeight: 24, letterSpacing: -0.2, color: Colors.textPrimary },
  muted: { fontFamily: FontFamily.regular, fontSize: 13, lineHeight: 18, color: Colors.textMuted },
  body: { fontFamily: FontFamily.regular, fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  code: { fontFamily: FontFamily.mono, fontSize: 15, lineHeight: 20, color: Colors.textPrimary },
  divider: { borderTopWidth: 1, borderTopColor: Colors.border },
  card: { backgroundColor: Colors.card, borderRadius: BorderRadii.card, borderWidth: 1, borderColor: Colors.border, padding: Spacing.lg },
});

const k = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  hidden: { backgroundColor: 'transparent' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 10, height: 28, borderRadius: BorderRadii.pill, borderWidth: 1 },
  chipCompact: { height: 24, paddingHorizontal: 8 },
  chipText: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 16 },

  barRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  barLabel: { flex: 1, fontFamily: FontFamily.regular, fontSize: 13, lineHeight: 18, color: Colors.textSecondary },
  barTime: { fontFamily: FontFamily.bold, fontSize: 16, lineHeight: 22 },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },

  thumb: { borderRadius: 10, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbImg: { width: '100%', height: '100%' },
  strip: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  more: { fontFamily: FontFamily.bold, fontSize: 14, color: Colors.primary, fontVariant: ['tabular-nums'] },

  five: { flexDirection: 'row', alignItems: 'flex-start' },
  fiveStep: { flex: 1, alignItems: 'center', gap: 4 },
  fiveMark: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  fiveLine: { flex: 1, height: 2, backgroundColor: Colors.border },
  fiveDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: Colors.border, backgroundColor: Colors.card, alignItems: 'center', justifyContent: 'center' },
  fiveInner: { width: 8, height: 8, borderRadius: 4 },
  fiveLabel: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 16, color: Colors.textMuted, textAlign: 'center' },
  fiveTime: { fontFamily: FontFamily.regular, fontSize: 12, lineHeight: 16, color: Colors.textMuted, textAlign: 'center' },

  tlRow: { flexDirection: 'row', gap: Spacing.md, minHeight: 52 },
  tlCol: { width: 16, alignItems: 'center' },
  tlDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 0, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  tlLine: { flex: 1, width: 2, marginVertical: 2 },
  tlBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Spacing.sm, paddingBottom: Spacing.md },
  tlLabel: { flex: 1, fontFamily: FontFamily.medium, fontSize: 15, lineHeight: 22, color: Colors.textPrimary },
  tlTime: { fontFamily: FontFamily.regular, fontSize: 13, lineHeight: 22, color: Colors.textMuted, textAlign: 'right' },

  banner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderWidth: 1, borderRadius: 12, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, minHeight: 48 },
  bannerTitle: { fontFamily: FontFamily.medium, fontSize: 14, lineHeight: 20, color: Colors.textPrimary },
  bannerText: { fontFamily: FontFamily.regular, fontSize: 13, lineHeight: 18, color: Colors.textSecondary },

  state: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.sm, minHeight: 240 },
  stateIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xs },
  stateTitle: { fontFamily: FontFamily.medium, fontSize: 17, lineHeight: 24, color: Colors.textPrimary, textAlign: 'center' },
  stateMessage: { fontFamily: FontFamily.regular, fontSize: 14, lineHeight: 20, color: Colors.textSecondary, textAlign: 'center', maxWidth: 340 },
  stateBtn: { marginTop: Spacing.md, alignSelf: 'stretch', maxWidth: 320, width: '100%' },

  kv: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, minHeight: 36 },
  kvLabel: { flex: 1, fontFamily: FontFamily.regular, fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  kvValue: { fontFamily: FontFamily.medium, fontSize: 14, lineHeight: 20, color: Colors.textPrimary, textAlign: 'right' },
  kvStrong: { fontFamily: FontFamily.bold, color: Colors.textPrimary, fontSize: 15 },
});
