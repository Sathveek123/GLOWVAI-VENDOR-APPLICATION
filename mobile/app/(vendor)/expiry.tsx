/**
 * Batches and expiry (PRD screen 16). The store's products that have a batch number or expiry
 * date, soonest expiry first. Dates are saved with PUT /api/vendor/inventory (`batchNo`,
 * `expiryDate`) from the same stock sheet as Inventory; tap a row to change them. A product
 * without a date is added from Inventory (open a product, fill in the batch and expiry).
 * File: mobile/app/(vendor)/expiry.tsx
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import ScreenShell from '../../src/components/ScreenShell';
import { Colors, Spacing as S } from '../../src/theme/tokens';
import { FontFamily, TypeScale } from '../../src/theme/typography';
import { useDocumentTitle } from '../../src/features/onboarding/kit';
import { catalogTitle } from '../../src/features/catalog/catalogSource';
import { useCatalogue } from '../../src/features/catalog/hooks';
import { useInventory } from '../../src/features/catalog/inventory';
import StockSheet from '../../src/features/catalog/StockSheet';
import { EmptyState, Pill, ProductThumb, SkeletonRows, Toast, cardStyle, useToast } from '../../src/features/catalog/ui';
import { daysToExpiry, expiryLabel } from '../../src/services/vendorApi/vendorGapRules';

export default function ExpiryScreen() {
  const router = useRouter();
  useDocumentTitle('Batches and expiry');
  const catalogue = useCatalogue();
  const { inventory, status: inv, reload } = useInventory();
  const { toast, showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const rows = useMemo(() => {
    const out = [];
    for (const record of Object.values(inventory)) {
      if (record.variantId || (!record.batchNo && !record.expiryDate)) continue;
      const product = catalogue.byId.get(record.productId);
      if (!product) continue;
      out.push({ product, record, days: daysToExpiry(record.expiryDate, now) });
    }
    // Soonest expiry first; products with a batch but no date go last.
    return out.sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity));
  }, [inventory, catalogue.byId, now]);

  const editing = rows.find(r => r.product.id === editingId) ?? null;
  const loading = !inv.hasLoaded && inv.state !== 'error';

  return (
    <ScreenShell header={{ title: 'Batches and expiry', showBack: true }} backgroundColor={Colors.surface} contentContainerStyle={s.scroll}>
      <View style={s.stack}>
        {loading || (catalogue.state === 'loading' && rows.length === 0) ? (
          <SkeletonRows count={3} />
        ) : inv.state === 'error' && !inv.hasLoaded ? (
          <EmptyState
            tone="danger"
            icon="alert-circle-outline"
            title="We could not load your stock"
            message="Check your internet and try again."
            action={{ label: 'Try again', onPress: () => void reload() }}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title="No batches or expiry dates yet"
            message="Open a product in Inventory and fill in its batch number and expiry date. It shows here, soonest expiry first."
            action={{ label: 'Go to Inventory', onPress: () => router.replace('/(vendor)/catalog' as never) }}
          />
        ) : (
          rows.map(({ product, record, days }) => (
            <Pressable
              key={product.id}
              onPress={() => setEditingId(product.id)}
              accessibilityRole="button"
              accessibilityLabel={`${catalogTitle(product)}, ${[record.batchNo ? `batch ${record.batchNo}` : '', expiryLabel(days)].filter(Boolean).join(', ')}. Change batch or expiry`}
              style={({ pressed }) => [cardStyle, s.row, pressed && { backgroundColor: Colors.surface }]}
            >
              <ProductThumb uri={product.pictures[0]} brand={product.brandName} label={product.productName} size={48} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={s.name} numberOfLines={2}>{catalogTitle(product)}</Text>
                <Text style={s.meta}>
                  {[record.batchNo ? `Batch ${record.batchNo}` : '', record.expiryDate ? `Expiry ${record.expiryDate}` : '', `${record.stock} on the shelf`]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              {days !== null ? <Pill label={expiryLabel(days)} tone={days < 0 ? 'danger' : days <= 30 ? 'warning' : 'neutral'} /> : null}
            </Pressable>
          ))
        )}
      </View>

      <StockSheet
        product={editing?.product ?? null}
        record={editing?.record}
        onClose={() => setEditingId(null)}
        onSaved={message => {
          setEditingId(null);
          showToast(message);
        }}
      />
      <Toast text={toast} bottom={24} />
    </ScreenShell>
  );
}

const s = StyleSheet.create({
  scroll: { padding: S.lg, paddingBottom: S.xl },
  stack: { gap: S.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, minHeight: 72 },
  name: { fontFamily: FontFamily.semibold, ...TypeScale.bodyStrong, color: Colors.textPrimary },
  meta: { ...TypeScale.caption, color: Colors.textSecondary },
});
