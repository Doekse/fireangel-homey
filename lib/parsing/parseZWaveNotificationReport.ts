import type { CapabilityUpdate } from './types';

/**
 * Decodes FireAngel Z-Wave Notification CC reports into capability updates.
 * Pure functions with no Homey dependency, so the event tables can be read and tested on their own;
 * the device decides which of the updates its manifest actually has capabilities for.
 */

/** Decoded NOTIFICATION_REPORT payload; the keys depend on the command class version. */
export type ZWaveNotificationReport = Record<string, unknown>;

/** Route keys for the notification types the modules report. */
type NotificationType = 'smoke' | 'co' | 'heat' | 'system';

/** Notification types that map to a host alarm (everything except the module's own `system` events). */
type HostType = Exclude<NotificationType, 'system'>;

/** Maintenance flags in the order `alarm_eol`, `alarm_maintanance_inspection`, `alarm_maintanance_dust`. */
type MaintenanceFlags = [eol: boolean, inspection: boolean, dust: boolean];

/** A notification report reduced to the routing key and event code this parser acts on. */
interface ParsedNotification {
  type: NotificationType;
  event: number;
}

/** Maps CC notification type bytes to route keys; strings on the decoded payload are not used here. */
const ZW_NOTIFICATION_TYPE: Record<number, NotificationType> = {
  1: 'smoke',
  2: 'co',
  4: 'heat',
  9: 'system',
};

const IDLE = new Set([0]);
const SMOKE_ALARM_EVENTS = new Set([1, 2]);
const HARDWARE_FAILURE = new Set([1]);
const TAMPER = new Set([6]);

const TEST_ACTIVE_EVENTS: Record<HostType, Set<number>> = {
  smoke: new Set([3]),
  heat: new Set([7]),
  co: new Set([3]),
};

const ALARM_CAPABILITY: Record<HostType, string> = {
  smoke: 'alarm_smoke',
  heat: 'alarm_heat',
  co: 'alarm_co',
};

/**
 * Maintenance codes differ by host type.
 * CO uses the Notification CC V8 event numbers FireAngel published for smoke. The module manual has no CO table, and that spec has no dust event.
 */
const MAINTENANCE_EVENT_ROWS: Record<HostType, Array<[number[], MaintenanceFlags]>> = {
  smoke: [
    [[5], [true, false, false]],
    [[7], [false, true, false]],
    [[8], [false, false, true]],
  ],
  heat: [
    [[8], [true, false, false]],
    [[11], [false, true, false]],
    [[12], [false, false, true]],
  ],
  co: [
    [[5], [true, false, false]],
    [[7], [false, true, false]],
  ],
};

/**
 * Routing uses the wire type byte from `Notification Type (Raw)`; `Notification Type` is not that byte on decoded payloads.
 *
 * @param report - Decoded NOTIFICATION_REPORT payload
 * @returns The routing key and event code, or null when the report is not one these modules send
 */
function parseRoute(report: ZWaveNotificationReport | null | undefined): ParsedNotification | null {
  if (!report) return null;

  const rawType = report['Notification Type (Raw)'];
  if (!Buffer.isBuffer(rawType) || rawType.length < 1) return null;

  const type = ZW_NOTIFICATION_TYPE[rawType.readUInt8(0)];
  if (!type) return null;

  const event = report.Event;
  if (typeof event !== 'number' || !Number.isFinite(event)) return null;

  return { type, event };
}

/**
 * Ignores unknown event codes so unrelated notifications do not flip the capability off or on by mistake.
 *
 * @param capabilityId - Boolean capability to update
 * @param event - Event code from the notification report
 * @param activeEvents - Event codes that mean the capability is on
 */
function updateFromEvent(capabilityId: string, event: number, activeEvents: Set<number>): CapabilityUpdate[] {
  if (!activeEvents.has(event) && !IDLE.has(event)) return [];
  return [{ capabilityId, value: activeEvents.has(event) }];
}

/**
 * The module reports one maintenance condition per notification, so all three flags are always written together
 * to stay consistent with that. An idle event clears all of them.
 *
 * @param type - Host type, which decides the event table
 * @param event - Event code from the notification report
 */
function maintenanceUpdates(type: HostType, event: number): CapabilityUpdate[] {
  let flags: MaintenanceFlags | undefined;
  if (IDLE.has(event)) {
    flags = [false, false, false];
  } else {
    flags = MAINTENANCE_EVENT_ROWS[type].find(([codes]) => codes.includes(event))?.[1];
  }
  if (!flags) return [];

  const [eol, inspection, dust] = flags;
  return [
    { capabilityId: 'alarm_eol', value: eol },
    { capabilityId: 'alarm_maintanance_inspection', value: inspection },
    { capabilityId: 'alarm_maintanance_dust', value: dust },
  ];
}

/**
 * Maps one NOTIFICATION_REPORT to every capability it affects. Stock NOTIFICATION capability parsers do not cover
 * these modules’ multi-capability reports, so a single report can yield test, maintenance and main-alarm updates.
 *
 * @param report - Decoded NOTIFICATION_REPORT payload
 * @returns Updates in the order they should be applied; empty when the report is not relevant
 */
export default function parseZWaveNotificationReport(report: ZWaveNotificationReport | null | undefined): CapabilityUpdate[] {
  const parsed = parseRoute(report);
  if (!parsed) return [];

  const { type, event } = parsed;

  if (type === 'system') {
    return [
      ...updateFromEvent('alarm_problem', event, HARDWARE_FAILURE),
      ...updateFromEvent('alarm_tamper', event, TAMPER),
    ];
  }

  const updates: CapabilityUpdate[] = [
    ...updateFromEvent('alarm_test', event, TEST_ACTIVE_EVENTS[type]),
    ...maintenanceUpdates(type, event),
  ];

  if (SMOKE_ALARM_EVENTS.has(event)) {
    updates.push({ capabilityId: ALARM_CAPABILITY[type], value: true });
  } else if (IDLE.has(event)) {
    updates.push({ capabilityId: ALARM_CAPABILITY[type], value: false });
  }

  return updates;
}
