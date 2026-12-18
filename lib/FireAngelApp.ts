import Homey from 'homey';

/** Arguments Homey passes to a device-scoped Flow condition card. */
interface DeviceConditionArgs {
  device: Homey.Device;
}

/**
 * App entry logic for FireAngel.
 * Keeps `app.ts` as a one-line Homey shim so shared logic lives under `lib/`.
 */
export default class FireAngelApp extends Homey.App {

  async onInit(): Promise<void> {
    this.log('FireAngel app has been initialized');

    this.registerConditionFlowCard('inspection_required', 'alarm_maintanance_inspection');
    this.registerConditionFlowCard('cleaning_required', 'alarm_maintanance_dust');
    this.registerConditionFlowCard('device_should_be_replaced', 'alarm_eol');
  }

  /**
   * Answers a condition card from one boolean capability, so cards only differ by capability id.
   *
   * @param cardId - Id of the condition card in the Flow compose files
   * @param capabilityId - Boolean capability whose value answers the condition
   */
  private registerConditionFlowCard(cardId: string, capabilityId: string): void {
    this.homey.flow
      .getConditionCard(cardId)
      .registerRunListener((args: DeviceConditionArgs) => args.device.getCapabilityValue(capabilityId) === true);
  }

}
