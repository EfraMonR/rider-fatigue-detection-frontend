import { Injectable } from '@angular/core';
import { Geolocation } from '@capacitor/geolocation';

export interface GeoPosition {
  lat: number;
  lon: number;
}

@Injectable({ providedIn: 'root' })
export class GeolocationService {
  async getCurrentPosition(): Promise<GeoPosition | null> {
    try {
      const position = await Geolocation.getCurrentPosition({ timeout: 15000, enableHighAccuracy: false });
      return {
        lat: position.coords.latitude,
        lon: position.coords.longitude,
      };
    } catch {
      // Permission denied or unavailable — lat/lon are optional in backend
      return null;
    }
  }
}
