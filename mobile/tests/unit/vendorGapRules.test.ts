import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  batchNoError,
  bucketAmount,
  bucketLabel,
  canGiveBack,
  daysToExpiry,
  documentFileError,
  documentRows,
  expiryDateError,
  expiryLabel,
  giveBackBody,
  giveBackError,
  normalizeBuckets,
  normalizeDocuments,
  offerCountdown,
  offlineReasonError,
  offlineReasonValue,
} from '../../src/services/vendorApi/vendorGapRules.ts';

test('offer countdown shows minutes and seconds, then Overdue', () => {
  assert.deepEqual(offerCountdown(1_000_000 + 462_000, 1_000_000), { text: '7:42 left', overdue: false });
  assert.deepEqual(offerCountdown(1_000_000 + 5_000, 1_000_000), { text: '0:05 left', overdue: false });
  assert.deepEqual(offerCountdown(1_000_000, 1_000_000), { text: 'Overdue', overdue: true });
  assert.equal(offerCountdown(undefined, 1), null);
  assert.equal(offerCountdown(0, 1), null);
});

test('document rows list every slot and flag requested ones for re-upload', () => {
  const uploaded = normalizeDocuments([
    { key: 'pan', name: 'x', mime: 'image/png', size: 100, uploadedAt: 5 },
    { key: 'nope', mime: 'image/png' },
  ]);
  assert.equal(uploaded.length, 1);
  const rows = documentRows(uploaded, ['Bank proof', 'PAN card']);
  assert.deepEqual(rows.map(r => r.status), ['reupload', 'missing', 'missing', 'reupload']);
  assert.deepEqual(documentRows(uploaded, []).map(r => r.status), ['uploaded', 'missing', 'missing', 'missing']);
  assert.equal(documentRows([], [])[0].uploaded, null);
});

test('document file check enforces type and 300 KB', () => {
  assert.equal(documentFileError('image/jpeg', 1000), '');
  assert.equal(documentFileError('image/jpg', 1000), '');
  assert.equal(documentFileError('application/pdf', 300 * 1024), '');
  assert.match(documentFileError('image/gif', 10), /JPG, PNG, WebP or PDF/);
  assert.match(documentFileError('image/png', 300 * 1024 + 1), /under 300 KB/);
});

test('give back is allowed only while accepted or packed and needs a reason', () => {
  assert.equal(canGiveBack('VENDOR_ACCEPTED'), true);
  assert.equal(canGiveBack('PACKED'), true);
  assert.equal(canGiveBack('READY_FOR_PICKUP'), false);
  assert.equal(canGiveBack('PLACED'), false);
  assert.equal(canGiveBack(undefined), false);
  assert.match(giveBackError(null, ''), /Choose why/);
  assert.match(giveBackError('OTHER', ' a '), /short note/);
  assert.equal(giveBackError('STORE_BUSY', ''), '');
  assert.deepEqual(giveBackBody('STORE_BUSY', 'ignored'), { reason: 'STORE_BUSY' });
  assert.deepEqual(giveBackBody('OTHER', '  broke  '), { reason: 'OTHER', note: 'broke' });
});

test('earnings buckets keep valid rows and prefer net over gross', () => {
  const rows = normalizeBuckets([
    { key: '2026-12-03', orders: 2, gross: 500, commission: 50, net: 450 },
    { key: '2026-12-02', orders: 1, gross: '200', commission: null, net: null },
    { key: 'bad', orders: 1, gross: 1 },
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual(bucketAmount(rows[0]), { value: 450, isNet: true });
  assert.deepEqual(bucketAmount(rows[1]), { value: 200, isNet: false });
  assert.deepEqual(normalizeBuckets(undefined), []);
  assert.equal(bucketLabel('2026-12-03', 'daily'), '3 Dec');
  assert.equal(bucketLabel('2026-12-01', 'weekly'), 'Week of 1 Dec');
});

test('offline reason is optional, 3 to 120 characters', () => {
  assert.equal(offlineReasonError(''), '');
  assert.equal(offlineReasonError('  '), '');
  assert.match(offlineReasonError('ab'), /at least 3/);
  assert.match(offlineReasonError('x'.repeat(121)), /under 120/);
  assert.equal(offlineReasonValue('  Closed for stock count '), 'Closed for stock count');
  assert.equal(offlineReasonValue(''), undefined);
  assert.equal(offlineReasonValue('ab'), undefined);
});

test('batch number and expiry date checks', () => {
  assert.equal(batchNoError('B-2026/09'), '');
  assert.match(batchNoError('x'.repeat(31)), /under 30/);
  assert.match(batchNoError('<b>'), /cannot contain/);
  assert.equal(expiryDateError(''), '');
  assert.equal(expiryDateError('2027-03-31'), '');
  assert.match(expiryDateError('31-03-2027'), /like 2027-03-31/);
  assert.match(expiryDateError('2027-02-31'), /does not exist/);
});

test('days to expiry and its label', () => {
  const now = Date.parse('2026-12-03T10:00:00Z');
  assert.equal(daysToExpiry('2026-12-10', now), 7);
  assert.equal(daysToExpiry('2026-12-03', now), 0);
  assert.equal(daysToExpiry('2026-12-01', now), -2);
  assert.equal(daysToExpiry('', now), null);
  assert.equal(expiryLabel(7), 'Expires in 7 days');
  assert.equal(expiryLabel(0), 'Expires today');
  assert.equal(expiryLabel(-1), 'Expired 1 day ago');
  assert.equal(expiryLabel(null), '');
});
