import assert from 'node:assert/strict';
import test from 'node:test';
import parseZigbeeZoneStatus from '../lib/parsing/parseZigbeeZoneStatus';
import type { CapabilityUpdate } from '../lib/parsing/types';

/** Builds the expected result; every capability is always present, in this order. */
function expected(fire = false, tamper = false, problem = false, battery = false): CapabilityUpdate[] {
  return [
    { capabilityId: 'alarm_fire', value: fire },
    { capabilityId: 'alarm_tamper', value: tamper },
    { capabilityId: 'alarm_problem', value: problem },
    { capabilityId: 'alarm_battery', value: battery },
  ];
}

test('no bits set clears every capability', () => {
  assert.deepEqual(parseZigbeeZoneStatus([]), expected());
});

test('alarm1 raises the fire alarm', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['alarm1']), expected(true));
});

test('alarm2 raises the fire alarm', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['alarm2']), expected(true));
});

test('alarm1 and alarm2 together still give a single fire alarm', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['alarm1', 'alarm2']), expected(true));
});

test('tamper raises the tamper alarm only', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['tamper']), expected(false, true));
});

test('trouble raises the problem alarm', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['trouble']), expected(false, false, true));
});

test('batteryDefect raises the problem alarm, not the low battery alarm', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['batteryDefect']), expected(false, false, true));
});

test('the battery bit raises the low battery alarm, not the problem alarm', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['battery']), expected(false, false, false, true));
});

test('several bits map independently', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['alarm1', 'tamper', 'trouble', 'battery']), expected(true, true, true, true));
});

test('the test bit is left to the device, so it changes nothing here', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['test']), expected());
});

test('unknown and differently-cased bits are ignored', () => {
  assert.deepEqual(parseZigbeeZoneStatus(['reserved', 'ac_mains', 'Alarm1', 'TAMPER']), expected());
});
