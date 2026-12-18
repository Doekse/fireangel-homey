import { ZigBeeDevice } from 'homey-zigbeedriver';
import { IASZoneCluster } from 'zigbee-clusters';
import type { ZCLNode } from 'zigbee-clusters';

/** Zone status bits, decoded by zigbee-clusters from the IAS Zone `zoneStatus` bitmap. */
interface ZoneStatus {
  getBits(): string[];
}

/** Payload of an IAS Zone `zoneStatusChangeNotification` command. */
interface ZoneStatusPayload {
  zoneStatus: ZoneStatus;
}

/** Receives the names of the zone status bits that are set. */
export type ZoneStatusListener = (flags: string[]) => void | Promise<void>;

/** The IAS Zone cluster as used here; the zigbee-clusters typings do not describe its command callbacks. */
interface ZoneStatusCluster {
  onZoneStatusChangeNotification: (payload: ZoneStatusPayload) => Promise<void>;
}

/**
 * Centralizes IAS Zone status wiring so Zigbee drivers only decide what a status change means
 * instead of repeating cluster plumbing.
 */
export default class FireAngelZigbeeDevice extends ZigBeeDevice {

  /**
   * Defines one reusable IAS listener path so per-driver code focuses on status-to-capability rules.
   *
   * @param zclNode - Node whose IAS Zone cluster reports the status
   * @param listener - Called with the set status bits on every zone status change notification
   * @param endpointId - Endpoint hosting the IAS Zone cluster; looked up when omitted
   */
  registerZoneStatusListener(zclNode: ZCLNode, listener: ZoneStatusListener, endpointId?: number): void {
    const endpoint = endpointId ?? this.getClusterEndpoint(IASZoneCluster) ?? 1;

    const cluster = zclNode.endpoints[endpoint].clusters[IASZoneCluster.NAME] as unknown as ZoneStatusCluster;

    cluster.onZoneStatusChangeNotification = async (payload) => {
      await listener(payload.zoneStatus.getBits());
    };
  }

}
