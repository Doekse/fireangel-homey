/**
 * Minimal typings for `homey-zwavedriver`, which ships none.
 * Covers the part of the API this app uses plus the common helpers, so extend it when a driver needs more.
 */
declare module 'homey-zwavedriver' {
  import Homey, { ZwaveNode } from 'homey';

  interface ZwaveDeviceInitPayload {
    node: ZwaveNode;
  }

  interface ZwaveCapabilityOptions {
    get?: string;
    getOpts?: {
      getOnStart?: boolean;
      getOnOnline?: boolean;
      pollInterval?: number | string;
    };
    getParser?: (value: any, opts?: any) => Record<string, any> | null;
    set?: string;
    setParser?: (value: any, opts?: any) => Record<string, any> | null | Promise<Record<string, any> | null>;
    report?: string;
    reportParser?: (report: Record<string, any>) => any;
    reportParserOverride?: boolean;
    multiChannelNodeId?: number;
  }

  /** Decoded command report; the keys depend on the command class and command. */
  type ZwaveReport = Record<string, any>;

  class ZwaveDevice extends Homey.Device {
    /** Set once Homey has resolved the Z-Wave node, before `onNodeInit` runs. */
    node: ZwaveNode;

    onNodeInit(payload: ZwaveDeviceInitPayload): void | Promise<void>;
    registerCapability(capabilityId: string, commandClassId: string, options?: ZwaveCapabilityOptions): void;
    registerSetting(settingId: string, parser: (value: any) => any): void;
    registerReportListener(commandClassId: string, commandId: string, listener: (report: ZwaveReport) => void): void;
    registerMultiChannelReportListener(
      multiChannelNodeId: number,
      commandClassId: string,
      commandId: string,
      listener: (report: ZwaveReport) => void,
    ): void;

    hasCommandClass(commandClassId: string, options?: { multiChannelNodeId?: number }): boolean;
    getCommandClass(commandClassId: string, options?: { multiChannelNodeId?: number }): any;
    executeCapabilitySetCommand(capabilityId: string, commandClassId: string, value: any, options?: object): Promise<any>;
    refreshCapabilityValue(capabilityId: string, commandClassId: string): Promise<any>;
    configurationGet(options: { index: number; id?: string }): Promise<any>;
    configurationSet(options: { index?: number; id?: string; size?: number; signed?: boolean }, value: any): Promise<any>;
    meterReset(options?: { multiChannelNodeId?: number }, commandOptions?: object): Promise<any>;
    printNode(): void;
    enableDebug(): void;
    disableDebug(): void;
  }

  class ZwaveLightDevice extends ZwaveDevice {}

  const Util: Record<string, (...args: any[]) => any>;
}
