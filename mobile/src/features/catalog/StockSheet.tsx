/**
 * Set stock for one GlowVai product: how many are on the shelf, whether the store is
 * selling it, and an optional own price (at most the MRP). One Save, one PUT
 * /api/vendor/inventory; the sheet closes only after GlowVai confirms.
 * File: mobile/src/features/catalog/StockSheet.tsx
 */
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Switch, TextInput, Platform } from 'react-native';
import { Colors, Spacing as S } from '../../theme/tokens';
import { FontFamily, TypeScale } from '../../theme/typography';
import { friendlyError } from '../../services/vendorApi/http';
import { MAX_STOCK, type CatalogVariant, type InventoryRecord } from '../../services/vendorApi/inventory';
import { Banner, PrimaryButton } from '../../ui/orderKit';
import { catalogTitle, type CatalogProduct } from './catalogSource';
import { saveInventory } from './inventory';
import { ProductThumb, Sheet } from './ui';
import { formatRupees, priceError } from './stock';
import { batchNoError, expiryDateError } from '../../services/vendorApi/vendorGapRules';

const QUICK = [1, 6, 12];

export default function StockSheet({
  product,
  record,
  variant,
  onClose,
  onSaved,
}: {
  product: CatalogProduct | null;
  /** The store's line: the product line, or the variant line when `variant` is set. */
  record?: InventoryRecord;
  /** When set, this sheet edits one variant: stock and availability only. Its price and MRP are GlowVai's. */
  variant?: CatalogVariant | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [qty, setQty] = useState('');
  const [available, setAvailable] = useState(true);
  const [price, setPrice] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [expiry, setExpiry] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!product) return;
    setQty(record ? String(record.stock) : '');
    setAvailable(record ? record.isAvailable : true);
    setPrice(record?.unitPriceOverride ? String(record.unitPriceOverride) : '');
    setBatchNo(record?.batchNo ?? '');
    setExpiry(record?.expiryDate ?? '');
    setError('');
    setSaving(false);
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!product) return <Sheet visible={false} title="" onClose={onClose}>{null}</Sheet>;

  const trimmed = qty.trim();
  const parsed = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
  let qtyError = '';
  if (trimmed === '') qtyError = 'Enter how many are on the shelf now.';
  else if (!Number.isInteger(parsed)) qtyError = 'Use whole numbers only, 0 or more.';
  else if (parsed > MAX_STOCK) qtyError = `That is more than ${MAX_STOCK.toLocaleString('en-IN')}. Check the number.`;
  const pErr = variant ? '' : priceError(price, product.mrp);
  const priceValue = variant || !price.trim() ? undefined : Number(price.trim());

  const bErr = variant ? '' : batchNoError(batchNo);
  const eErr = variant ? '' : expiryDateError(expiry);
  const changed =
    !record ||
    (!variant && (batchNo.trim() !== (record.batchNo ?? '') || expiry.trim() !== (record.expiryDate ?? ''))) ||
    parsed !== record.stock ||
    available !== record.isAvailable ||
    (priceValue ?? 0) !== (record.unitPriceOverride ?? 0);
  const canSave = !qtyError && !pErr && !bErr && !eErr && changed && !saving;
  const variantLabel = variant ? ` · ${variant.label}` : '';

  const bump = (n: number) => {
    const base = Number.isInteger(parsed) ? parsed : 0;
    setQty(String(Math.min(MAX_STOCK, base + n)));
    setError('');
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setError('');
    try {
      await saveInventory([
        variant
          ? { productId: product.id, variantId: variant.id, stock: parsed, isAvailable: available }
          : { productId: product.id, stock: parsed, isAvailable: available, unitPriceOverride: priceValue, batchNo: batchNo.trim() || undefined, expiryDate: expiry.trim() || undefined },
      ]);
      onSaved(
        !available
          ? 'Saved. This product is paused for your store.'
          : parsed === 0
            ? 'Saved. This product is out of stock in your store.'
            : `Saved: ${parsed} on the shelf.`,
      );
    } catch (err) {
      setError(`Not saved. ${friendlyError(err)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible
      title={variant ? 'Update variant stock' : record ? 'Update stock' : 'Add to your store'}
      onClose={onClose}
      footer={
        <PrimaryButton
          label={saving ? 'Saving' : 'Save'}
          onPress={save}
          busy={saving}
          disabled={!canSave}
          accessibilityLabel={`Save stock for ${product.productName}`}
        />
      }
    >
      <View style={st.product}>
        <ProductThumb uri={product.pictures[0]} brand={product.brandName} label={product.productName} size={56} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          {product.brandName ? <Text style={st.brand}>{product.brandName}</Text> : null}
          <Text style={st.name} numberOfLines={2}>{catalogTitle(product)}{variantLabel}</Text>
          <Text style={st.meta}>
            {variant
              ? `GlowVai price ${formatRupees(variant.price)}${variant.mrp > variant.price ? ` · MRP ${formatRupees(variant.mrp)}` : ''}`
              : `GlowVai price ${formatRupees(product.brandPrice)}${product.mrp > product.brandPrice ? ` · MRP ${formatRupees(product.mrp)}` : ''}`}
          </Text>
        </View>
      </View>
      {variant ? (
        <Text style={st.hint}>
          Price and MRP for this option come from GlowVai and cannot be changed here.
          {variant.stock !== null ? ` GlowVai holds ${variant.stock} for sale.` : ''}
        </Text>
      ) : null}

      <Text style={st.label} nativeID="qtyLabel">How many are on the shelf now?</Text>
      <TextInput
        value={qty}
        onChangeText={t => {
          setQty(t.replace(/[^0-9]/g, '').slice(0, 6));
          setError('');
        }}
        keyboardType="number-pad"
        inputMode="numeric"
        placeholder="0"
        placeholderTextColor={Colors.textSubtle}
        accessibilityLabel="Units on the shelf"
        style={[st.input, st.qtyInput, !!qtyError && trimmed !== '' && st.inputError]}
      />
      {qtyError && trimmed !== '' ? <Text style={st.error}>{qtyError}</Text> : null}
      <View style={st.quickRow}>
        {QUICK.map(n => (
          <Pressable
            key={n}
            onPress={() => bump(n)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${n}`}
            style={({ pressed }) => [st.quick, pressed && { backgroundColor: Colors.primaryLight }]}
          >
            <Text style={st.quickText}>+{n}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={st.hint}>Count every unit you have for sale. Stock held for accepted orders is already taken off.</Text>

      <View style={st.switchRow}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={st.label}>Sell this product</Text>
          <Text style={st.hint}>{available ? 'GlowVai can send you orders for it.' : 'Paused: GlowVai will not send you orders for it.'}</Text>
        </View>
        <Switch
          value={available}
          onValueChange={v => {
            setAvailable(v);
            setError('');
          }}
          trackColor={{ false: Colors.borderStrong, true: Colors.primary }}
          thumbColor={Colors.card}
          {...({ activeThumbColor: Colors.card } as object)}
          accessibilityLabel="Sell this product"
        />
      </View>

      {!variant ? (
        <>
          <Text style={[st.label, { marginTop: S.lg }]}>Your price (optional)</Text>
          <View style={[st.input, st.priceWrap, !!pErr && st.inputError]}>
            <Text style={st.rupee}>₹</Text>
            <TextInput
              value={price}
              onChangeText={t => {
                setPrice(t.replace(/[^0-9.]/g, '').slice(0, 9));
                setError('');
              }}
              keyboardType="decimal-pad"
              inputMode="decimal"
              placeholder={String(Math.round(product.brandPrice))}
              placeholderTextColor={Colors.textSubtle}
              accessibilityLabel="Your price in rupees, optional"
              style={st.priceInput}
            />
          </View>
          {pErr ? (
            <Text style={st.error}>{pErr}</Text>
          ) : (
            <Text style={st.hint}>
              Leave empty to use the GlowVai price.{product.mrp > 0 ? ` At most the MRP, ${formatRupees(product.mrp)}.` : ''}
            </Text>
          )}

          <Text style={[st.label, { marginTop: S.lg }]}>Batch number (optional)</Text>
          <TextInput
            value={batchNo}
            onChangeText={t => {
              setBatchNo(t.slice(0, 30));
              setError('');
            }}
            autoCapitalize="characters"
            placeholder="For example B-2609"
            placeholderTextColor={Colors.textSubtle}
            accessibilityLabel="Batch number, optional"
            style={[st.input, !!bErr && st.inputError]}
          />
          {bErr ? <Text style={st.error}>{bErr}</Text> : null}

          <Text style={[st.label, { marginTop: S.lg }]}>Expiry date (optional)</Text>
          <TextInput
            value={expiry}
            onChangeText={t => {
              setExpiry(t.replace(/[^0-9-]/g, '').slice(0, 10));
              setError('');
            }}
            keyboardType="numbers-and-punctuation"
            placeholder="YYYY-MM-DD"
            placeholderTextColor={Colors.textSubtle}
            accessibilityLabel="Expiry date as year, month, day, optional"
            style={[st.input, !!eErr && expiry.trim().length === 10 && st.inputError]}
          />
          {eErr && expiry.trim().length === 10 ? <Text style={st.error}>{eErr}</Text> : <Text style={st.hint}>Write it like 2027-03-31.</Text>}
        </>
      ) : null}

      {error ? <View style={{ marginTop: S.md }}><Banner tone="danger" message={error} /></View> : null}
    </Sheet>
  );
}

const st = StyleSheet.create({
  product: { flexDirection: 'row', alignItems: 'center', gap: S.md, marginBottom: S.lg },
  brand: { ...TypeScale.caption, color: Colors.textMuted },
  name: { ...TypeScale.bodyStrong, color: Colors.textPrimary },
  meta: { ...TypeScale.caption, color: Colors.textSecondary },

  label: { fontFamily: FontFamily.semibold, fontSize: 14, lineHeight: 20, color: Colors.textPrimary, marginBottom: 6 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 10,
    paddingHorizontal: S.md,
    backgroundColor: Colors.card,
    fontFamily: FontFamily.regular,
    fontSize: 16,
    color: Colors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  inputError: { borderColor: Colors.danger },
  qtyInput: { fontFamily: FontFamily.semibold, fontSize: 20, fontVariant: ['tabular-nums'] },
  error: { ...TypeScale.caption, color: Colors.dangerText, marginTop: 4 },
  hint: { ...TypeScale.caption, color: Colors.textSecondary, marginTop: 4 },
  quickRow: { flexDirection: 'row', gap: S.sm, marginTop: S.sm },
  quick: {
    minWidth: 64,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: { fontFamily: FontFamily.semibold, fontSize: 15, color: Colors.primary },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    marginTop: S.lg,
    paddingTop: S.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  priceWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rupee: { fontFamily: FontFamily.semibold, fontSize: 16, color: Colors.textSecondary },
  priceInput: {
    flex: 1,
    minHeight: 46,
    fontFamily: FontFamily.regular,
    fontSize: 16,
    color: Colors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
});
