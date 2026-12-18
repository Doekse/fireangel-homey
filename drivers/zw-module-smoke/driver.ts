import Homey from 'homey';

/**
 * Z-Wave driver for the FireAngel smoke alarm module (ZW-Module).
 */
module.exports = class ZwModuleSmokeDriver extends Homey.Driver {

  /**
   * onInit is called when the driver is initialized.
   */
  async onInit(): Promise<void> {
    this.log('Smoke Alarm (ZW-Module) has been initialized');
  }

};
