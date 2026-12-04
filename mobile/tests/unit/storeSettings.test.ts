import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoursError, mapsUrl, parsePincodes, pincodeError, validCoordinates, formatCoordinates, isLocked } from '../../src/features/profile/storeSettings.ts';

test('coordinates must be inside India and finite', () => {
  assert.ok(validCoordinates({ latitude: 12.9716, longitude: 77.5946 }));
  assert.ok(!validCoordinates({ latitude: 0, longitude: 0 }));
  assert.ok(!validCoordinates({ latitude: 77.5, longitude: 12.9 }));
  assert.ok(!validCoordinates(null));
  assert.equal(formatCoordinates({ latitude: 12.9716, longitude: 77.5946 }), '12.97160, 77.59460');
  assert.ok(mapsUrl({ latitude: 12.9, longitude: 77.5 }).includes('query=12.9,77.5'));
});

test('pincodes are split, de-duplicated and checked', () => {
  assert.deepEqual(parsePincodes('560001, 560002 560001;560003'), ['560001', '560002', '560003']);
  assert.equal(pincodeError(['560001'], '560001'), '');
  assert.match(pincodeError([], '560001'), /at least one/);
  assert.match(pincodeError(['56000'], ''), /not a valid pincode/);
  assert.match(pincodeError(['560002'], '560001'), /must be included/);
});

test('opening hours need open before close', () => {
  assert.equal(hoursError({ time: '09:00', meridiem: 'AM' }, { time: '09:30', meridiem: 'PM' }), '');
  assert.match(hoursError({ time: '10:00', meridiem: 'PM' }, { time: '09:00', meridiem: 'AM' }), /after opening/);
  assert.match(hoursError({ time: '', meridiem: 'AM' }, { time: '09:00', meridiem: 'PM' }), /opening time/);
});

test('locked fields are read from the list', () => {
  assert.ok(isLocked(['operatingHours'], 'operatingHours'));
  assert.ok(!isLocked(undefined, 'coordinates'));
});

test('store map region is centred on the position', async () => {
  const { storeMapRegion } = await import('../../src/features/profile/storeSettings.ts');
  const r = storeMapRegion({ latitude: 12.9, longitude: 77.5 });
  assert.equal(r.latitude, 12.9);
  assert.equal(r.longitude, 77.5);
  assert.ok(r.latitudeDelta > 0 && r.longitudeDelta > 0);
});
