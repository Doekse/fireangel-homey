import assert from 'node:assert/strict';
import test from 'node:test';
import parseZWaveNotificationReport from '../lib/parsing/parseZWaveNotificationReport';
import type { CapabilityUpdate } from '../lib/parsing/types';

const SMOKE = 1;
const CO = 2;
const HEAT = 4;
const SYSTEM = 9;

/** A decoded NOTIFICATION_REPORT as zwavedriver delivers it: the wire type byte sits in `Notification Type (Raw)`. */
function report(typeByte: number, event: number): Record<string, unknown> {
  return { 'Notification Type (Raw)': Buffer.from([typeByte]), Event: event };
}

function update(capabilityId: string, value: boolean): CapabilityUpdate {
  return { capabilityId, value };
}

/** The three maintenance flags are always written together, in this order. */
function maintenance(eol: boolean, inspection: boolean, dust: boolean): CapabilityUpdate[] {
  return [
    update('alarm_eol', eol),
    update('alarm_maintanance_inspection', inspection),
    update('alarm_maintanance_dust', dust),
  ];
}

const MAINTENANCE_CLEARED = maintenance(false, false, false);

type Case = [description: string, typeByte: number, event: number, expected: CapabilityUpdate[]];

const HOST_CASES: Case[] = [
  // Smoke
  ['smoke: idle clears test, maintenance and alarm', SMOKE, 0, [update('alarm_test', false), ...MAINTENANCE_CLEARED, update('alarm_smoke', false)]],
  ['smoke: event 1 raises the alarm', SMOKE, 1, [update('alarm_smoke', true)]],
  ['smoke: event 2 raises the alarm', SMOKE, 2, [update('alarm_smoke', true)]],
  ['smoke: event 3 is the test button', SMOKE, 3, [update('alarm_test', true)]],
  ['smoke: event 5 is end of life', SMOKE, 5, maintenance(true, false, false)],
  ['smoke: event 7 is inspection required', SMOKE, 7, maintenance(false, true, false)],
  ['smoke: event 8 is cleaning required', SMOKE, 8, maintenance(false, false, true)],

  // Heat
  ['heat: idle clears test, maintenance and alarm', HEAT, 0, [update('alarm_test', false), ...MAINTENANCE_CLEARED, update('alarm_heat', false)]],
  ['heat: event 1 raises the alarm', HEAT, 1, [update('alarm_heat', true)]],
  ['heat: event 2 raises the alarm', HEAT, 2, [update('alarm_heat', true)]],
  ['heat: event 7 is the test button, not inspection', HEAT, 7, [update('alarm_test', true)]],
  ['heat: event 8 is end of life', HEAT, 8, maintenance(true, false, false)],
  ['heat: event 11 is inspection required', HEAT, 11, maintenance(false, true, false)],
  ['heat: event 12 is cleaning required', HEAT, 12, maintenance(false, false, true)],

  // CO
  ['co: idle clears test, maintenance and alarm', CO, 0, [update('alarm_test', false), ...MAINTENANCE_CLEARED, update('alarm_co', false)]],
  ['co: event 1 raises the alarm', CO, 1, [update('alarm_co', true)]],
  ['co: event 2 raises the alarm', CO, 2, [update('alarm_co', true)]],
  ['co: event 3 is the test button', CO, 3, [update('alarm_test', true)]],
  ['co: event 5 is end of life', CO, 5, maintenance(true, false, false)],
  ['co: event 7 is inspection required', CO, 7, maintenance(false, true, false)],
];

for (const [description, typeByte, event, expected] of HOST_CASES) {
  test(description, () => {
    assert.deepEqual(parseZWaveNotificationReport(report(typeByte, event)), expected);
  });
}

test('co: there is no dust event, so event 8 changes nothing', () => {
  assert.deepEqual(parseZWaveNotificationReport(report(CO, 8)), []);
});

test('system: event 1 is a hardware failure', () => {
  assert.deepEqual(parseZWaveNotificationReport(report(SYSTEM, 1)), [update('alarm_problem', true)]);
});

test('system: event 6 is tamper', () => {
  assert.deepEqual(parseZWaveNotificationReport(report(SYSTEM, 6)), [update('alarm_tamper', true)]);
});

test('system: idle clears both problem and tamper', () => {
  assert.deepEqual(parseZWaveNotificationReport(report(SYSTEM, 0)), [
    update('alarm_problem', false),
    update('alarm_tamper', false),
  ]);
});

test('unknown event codes change nothing for any notification type', () => {
  for (const typeByte of [SMOKE, CO, HEAT]) {
    for (const event of [4, 6, 9, 10, 13, 255]) {
      // Codes in the tables above are covered by their own cases.
      const isKnown = HOST_CASES.some(([, knownType, knownEvent]) => knownType === typeByte && knownEvent === event);
      if (!isKnown) assert.deepEqual(parseZWaveNotificationReport(report(typeByte, event)), [], `type ${typeByte} event ${event}`);
    }
  }
  for (const event of [2, 3, 4, 5, 7, 255]) {
    assert.deepEqual(parseZWaveNotificationReport(report(SYSTEM, event)), [], `system event ${event}`);
  }
});

test('an unknown notification type byte is ignored', () => {
  for (const typeByte of [0, 3, 5, 8, 10, 255]) {
    assert.deepEqual(parseZWaveNotificationReport(report(typeByte, 1)), [], `type ${typeByte}`);
  }
});

test('malformed reports are ignored', () => {
  const malformed: Array<Record<string, unknown> | null | undefined> = [
    null,
    undefined,
    {},
    { Event: 1 },
    { 'Notification Type (Raw)': Buffer.from([SMOKE]) },
    { 'Notification Type (Raw)': Buffer.alloc(0), Event: 1 },
    { 'Notification Type (Raw)': 'smoke', Event: 1 },
    { 'Notification Type (Raw)': SMOKE, Event: 1 },
    { 'Notification Type (Raw)': Buffer.from([SMOKE]), Event: '1' },
    { 'Notification Type (Raw)': Buffer.from([SMOKE]), Event: NaN },
    { 'Notification Type (Raw)': Buffer.from([SMOKE]), Event: Infinity },
  ];
  for (const input of malformed) {
    assert.deepEqual(parseZWaveNotificationReport(input), [], JSON.stringify(input));
  }
});

test('the decoded `Notification Type` string is not used for routing', () => {
  const input = { 'Notification Type': 'Smoke Alarm', Event: 1 };
  assert.deepEqual(parseZWaveNotificationReport(input), []);
});

test('only the first byte of the raw type is used', () => {
  const input = { 'Notification Type (Raw)': Buffer.from([SMOKE, 0xff]), Event: 1 };
  assert.deepEqual(parseZWaveNotificationReport(input), [update('alarm_smoke', true)]);
});
