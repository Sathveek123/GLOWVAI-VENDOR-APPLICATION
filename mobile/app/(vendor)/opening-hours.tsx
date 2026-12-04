/**
 * Opening hours (parity with the website Profile editor), saved with PATCH /api/vendor/profile { operatingHours }.
 * Times are typed as 12-hour (09:00 AM) and stored as 24-hour "HH:MM", the format the shop uses.
 * File: mobile/app/(vendor)/opening-hours.tsx
 */
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import ScreenShell from '../../src/components/ScreenShell';
import { Button, Card, Chip, ErrorState, Input, SectionTitle, SkeletonCards, Toast, useToast } from '../../src/ui';
import { LOCKED_COPY, hoursError, isLocked } from '../../src/features/profile/storeSettings';
import { hoursText } from '../../src/features/profile/account';
import { from24h, maskTime, to24h, type Meridiem } from '../../src/features/onboarding/validation';
import { accountApi, loadVendorMe, useVendorMe } from '../../src/services/vendorApi/account';
import { friendlyError } from '../../src/services/vendorApi/http';
import { Colors, Layout, Spacing } from '../../src/theme/tokens';
import { TypeScale } from '../../src/theme/typography';

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: [string, Meridiem];
  onChange: (v: [string, Meridiem]) => void;
}) {
  return (
    <View style={s.timeBlock}>
      <Input label={label} value={value[0]} onChangeText={v => onChange([maskTime(v), value[1]])} placeholder="09:00" keyboardType="number-pad" maxLength={5} />
      <View style={s.ampm}>
        <Chip label="AM" active={value[1] === 'AM'} onPress={() => onChange([value[0], 'AM'])} />
        <Chip label="PM" active={value[1] === 'PM'} onPress={() => onChange([value[0], 'PM'])} />
      </View>
    </View>
  );
}

export default function OpeningHoursScreen() {
  const router = useRouter();
  const { me, loading, error, refresh } = useVendorMe();
  const toast = useToast();
  const app = me?.vendor.application ?? null;
  const [open, setOpen] = useState<[string, Meridiem]>(['', 'AM']);
  const [close, setClose] = useState<[string, Meridiem]>(['', 'PM']);
  const [openToday, setOpenToday] = useState(true);
  const [seeded, setSeeded] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (app && !seeded) {
      setOpen(from24h(app.operatingHours?.openTime));
      setClose(from24h(app.operatingHours?.closeTime));
      setOpenToday(app.operatingHours?.isOpenToday !== false);
      setSeeded(true);
    }
  }, [app, seeded]);

  const locked = isLocked(app?.lockedFields, 'operatingHours');

  const save = async () => {
    const err = hoursError({ time: open[0], meridiem: open[1] }, { time: close[0], meridiem: close[1] });
    if (err) {
      setProblem(err);
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      await accountApi.updateProfile({
        operatingHours: { openTime: to24h(open[0], open[1]), closeTime: to24h(close[0], close[1]), isOpenToday: openToday },
      });
      await loadVendorMe(true).catch(() => {});
      toast.show('Opening hours saved');
    } catch (e) {
      setProblem(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenShell
      header={{ title: 'Opening hours', subtitle: 'When your store takes orders', showBack: true }}
      keyboardAvoiding
      onRefresh={refresh}
      refreshing={loading}
      contentContainerStyle={s.content}
    >
      <View style={s.body}>
        {!me && loading ? <SkeletonCards count={2} /> : null}
        {!me && error ? <ErrorState message={error} onRetry={refresh} title="Could not load your store" /> : null}
        {app ? (
          locked ? (
            <Card style={s.gap}>
              <Text style={s.title}>{LOCKED_COPY}</Text>
              <Text style={s.text}>{hoursText(app.operatingHours) || 'No hours added'}</Text>
              <Button label="Contact support" variant="secondary" compact onPress={() => router.push('/(vendor)/support')} />
            </Card>
          ) : (
            <Card style={s.gap}>
              <SectionTitle title="Daily hours" />
              <TimeField
                label="Opens at"
                value={open}
                onChange={v => {
                  setOpen(v);
                  setProblem(null);
                }}
              />
              <TimeField
                label="Closes at"
                value={close}
                onChange={v => {
                  setClose(v);
                  setProblem(null);
                }}
              />
              <View style={s.switchRow}>
                <Text style={s.title}>Open today</Text>
                <Switch
                  value={openToday}
                  onValueChange={setOpenToday}
                  trackColor={{ true: Colors.primary, false: Colors.borderStrong }}
                  thumbColor={Colors.card}
                  accessibilityLabel="Open today"
                />
              </View>
              {problem ? (
                <Text style={s.problem} accessibilityRole="alert">
                  {problem}
                </Text>
              ) : null}
              <Button label="Save opening hours" onPress={save} loading={saving} />
            </Card>
          )
        ) : null}
      </View>
      <Toast text={toast.text} />
    </ScreenShell>
  );
}

const s = StyleSheet.create({
  content: { paddingBottom: Spacing.xl },
  body: { padding: Layout.gutter, gap: Layout.gap, width: '100%', maxWidth: 720, alignSelf: 'center' },
  gap: { gap: Layout.gap },
  timeBlock: { gap: Spacing.sm },
  ampm: { flexDirection: 'row', gap: Spacing.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: Layout.touch },
  title: { ...TypeScale.title, color: Colors.textPrimary },
  text: { ...TypeScale.body, color: Colors.textSecondary },
  problem: { ...TypeScale.body, color: Colors.dangerText },
});
