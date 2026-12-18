import Homey from 'homey';

/**
 * Hosts CO-module driver lifecycle hooks so startup logging remains local to this product variant.
 */
module.exports = class ZwModuleCoDriver extends Homey.Driver {

  /**
   * onInit is called when the driver is initialized.
   */
  async onInit(): Promise<void> {
    this.log('CO Alarm (ZW-Module) has been initialized');
  }

};
