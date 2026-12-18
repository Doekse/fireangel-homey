import { ZwaveDevice } from 'homey-zwavedriver';
import parseZWaveNotificationReport from './parsing/parseZWaveNotificationReport';
import type { ZWaveNotificationReport } from './parsing/parseZWaveNotificationReport';

/**
 * Shared implementation for the smoke, heat, and CO Z-Wave drivers so capability mapping is not duplicated per manifest.
 * Decoding lives in {@link parseZWaveNotificationReport}; this class only applies the result to the capabilities the manifest has.
 */
export default class FireAngelZWaveDevice extends ZwaveDevice {

  /**
   * `BATTERY` maps cleanly through `registerCapability`; NOTIFICATION alarm routing is parsed separately, so it is subscribed here instead.
   */
  onNodeInit(): void {
    if (this.hasCapability('measure_battery')) {
      this.registerCapability('measure_battery', 'BATTERY');
    }

    this.registerReportListener(
      'NOTIFICATION',
      'NOTIFICATION_REPORT',
      (report) => {
        this.onNotificationReport(report).catch(this.error);
      },
    );
  }

  /**
   * Single handler so related capabilities update from the same parsed report without overlapping parsers.
   * Updates for capabilities this manifest does not declare are skipped, so one parser serves every variant.
   *
   * @param report - Decoded NOTIFICATION_REPORT payload
   */
  private async onNotificationReport(report: ZWaveNotificationReport | null | undefined): Promise<void> {
    for (const { capabilityId, value } of parseZWaveNotificationReport(report)) {
      if (this.hasCapability(capabilityId)) {
        await this.setCapabilityValue(capabilityId, value).catch(this.error);
      }
    }
  }

}
