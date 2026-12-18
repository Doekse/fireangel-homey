import type { ZigbeeDeviceInitPayload } from 'homey-zigbeedriver';
import FireAngelZigbeeDevice from '../../lib/FireAngelZigbeeDevice';
import parseZigbeeZoneStatus from '../../lib/parsing/parseZigbeeZoneStatus';

/** Time to keep `alarm_test` true after the IAS test bit clears (ms). */
const ALARM_TEST_HOLD_MS = 8000;

/**
 * FireAngel ZB module: maps IAS Zone status bits (after stack enrollment) to capabilities.
 * The bit mapping lives in {@link parseZigbeeZoneStatus}; this class applies it and owns `alarm_test`,
 * which needs a timer.
 */
class ZbModule extends FireAngelZigbeeDevice {

  private alarmTestClearTimer: ReturnType<ZbModule['homey']['setTimeout']> | null = null;

  async onNodeInit(payload: ZigbeeDeviceInitPayload): Promise<void> {
    await super.onNodeInit(payload);

    this.registerZoneStatusListener(payload.zclNode, (flags) => this.onZoneStatus(flags));
  }

  /**
   * @param flags - Names of the zone status bits that are set
   */
  private async onZoneStatus(flags: string[]): Promise<void> {
    for (const { capabilityId, value } of parseZigbeeZoneStatus(flags)) {
      await this.setCapabilityValue(capabilityId, value);
    }
    await this.setCapabilityValue('alarm_test', this.alarmTestFromZoneStatus(flags));
  }

  /**
   * Derives `alarm_test` from the IAS test bit but holds `true` for {@link ALARM_TEST_HOLD_MS} after the
   * bit drops so short test pulses remain visible to Homey.
   *
   * @param flags - Names of the zone status bits that are set
   */
  private alarmTestFromZoneStatus(flags: string[]): boolean {
    if (flags.includes('test')) {
      if (this.alarmTestClearTimer != null) {
        this.homey.clearTimeout(this.alarmTestClearTimer);
        this.alarmTestClearTimer = null;
      }
      return true;
    }
    const holding = this.getCapabilityValue('alarm_test') === true || this.alarmTestClearTimer != null;
    if (!holding) {
      return false;
    }
    if (this.alarmTestClearTimer == null) {
      this.alarmTestClearTimer = this.homey.setTimeout(() => {
        this.alarmTestClearTimer = null;
        this.setCapabilityValue('alarm_test', false).catch(this.error);
      }, ALARM_TEST_HOLD_MS);
    }
    return true;
  }

  async onUninit(): Promise<void> {
    if (this.alarmTestClearTimer != null) {
      this.homey.clearTimeout(this.alarmTestClearTimer);
      this.alarmTestClearTimer = null;
    }
    await super.onUninit();
    this.log('Device successfully uninitialized');
  }

}

module.exports = ZbModule;
