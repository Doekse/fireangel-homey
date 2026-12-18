import type { CapabilityUpdate } from './types';

/**
 * Decodes the IAS Zone status bits of the FireAngel ZB module into capability updates.
 * Pure function with no Homey dependency, so the bit mapping can be read and tested on its own.
 *
 * `alarm_test` is not decoded here: the test bit is held for a while after it clears, which needs a timer
 * and the current capability value, so the device owns that one.
 *
 * Uses `alarm_fire` so smoke- and heat-head combinations share one capability.
 *
 * @param flags - Names of the zone status bits that are set, as returned by `zoneStatus.getBits()`
 * @returns One update per capability, always in the same order
 */
export default function parseZigbeeZoneStatus(flags: string[]): CapabilityUpdate[] {
  return [
    { capabilityId: 'alarm_fire', value: flags.includes('alarm1') || flags.includes('alarm2') },
    { capabilityId: 'alarm_tamper', value: flags.includes('tamper') },
    { capabilityId: 'alarm_problem', value: flags.includes('trouble') || flags.includes('batteryDefect') },
    { capabilityId: 'alarm_battery', value: flags.includes('battery') },
  ];
}
