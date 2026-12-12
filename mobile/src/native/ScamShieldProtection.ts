import { NativeModules, Platform } from "react-native";

export interface ProtectionPermissionStatus {
  smsGranted: boolean;
  notificationListenerEnabled: boolean;
  callScreeningSupported: boolean;
}

const NativeProtection = NativeModules.ScamShieldProtection;

export const ScamShieldProtection = {
  async getStatus(): Promise<ProtectionPermissionStatus> {
    if (Platform.OS !== "android" || !NativeProtection) {
      return {
        smsGranted: false,
        notificationListenerEnabled: false,
        callScreeningSupported: false,
      };
    }
    return NativeProtection.getPermissionStatus();
  },
  openNotificationListenerSettings(): void {
    if (Platform.OS === "android" && NativeProtection) {
      NativeProtection.openNotificationListenerSettings();
    }
  },
  requestCallScreeningRole(): void {
    if (Platform.OS === "android" && NativeProtection) {
      NativeProtection.requestCallScreeningRole();
    }
  },
};
