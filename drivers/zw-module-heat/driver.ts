import Homey from 'homey';

/**
 * Hosts heat-module driver lifecycle hooks so startup logging remains local to this product variant.
 */
module.exports = class ZwModuleHeatDriver extends Homey.Driver {

  /**
   * onInit is called when the driver is initialized.
   */
  async onInit(): Promise<void> {
    this.log('Heat Alarm (ZW-Module) has been initialized');
  }

};
