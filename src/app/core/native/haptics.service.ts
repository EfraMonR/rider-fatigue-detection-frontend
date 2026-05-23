import { Injectable } from '@angular/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

@Injectable({ providedIn: 'root' })
export class HapticsService {
  async alert(): Promise<void> {
    try {
      await Haptics.impact({ style: ImpactStyle.Heavy });
      await Haptics.notification({ type: NotificationType.Warning });
    } catch { /* no-op on web */ }
  }

  async success(): Promise<void> {
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch { /* no-op on web */ }
  }
}
