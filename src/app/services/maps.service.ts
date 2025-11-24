import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface MapConfig {
  center: { lat: number; lng: number };
  zoom: number;
  mapTypeId: google.maps.MapTypeId | string;
}

export interface MapLocation {
  uuid: string;
  name: string;
  type: 'nursery' | 'agroprocessor' | 'cost_of_production';
  district: string;
  address?: string;
  description?: string;
  locationType?: string;
  locationId?: string;
  latitude?: number;
  longitude?: number;
  coordinates?: { lat: number; lng: number }[];
  polygon?: google.maps.LatLngLiteral[];
  color?: string;
  status?: string;
  createdDate?: string | Date;
  size?: string;
  area?: number;
  metadata?: any;
}

@Injectable({ providedIn: 'root' })
export class MapsService {
  private mapLocationsSubject = new BehaviorSubject<MapLocation[]>([]);
  mapLocations$ = this.mapLocationsSubject.asObservable();

  private googleMapsLoadedSubject = new BehaviorSubject<boolean>(false);
  isGoogleMapsLoaded$ = this.googleMapsLoadedSubject.asObservable();

  constructor() {}

  // ------------------------------------------------------------------
  // CONFIG + GOOGLE MAPS STATE
  // ------------------------------------------------------------------
  getDefaultConfig(): MapConfig {
    return {
      center: { lat: 17.25, lng: -88.77 }, // roughly Belize
      zoom: 7,
      mapTypeId: 'roadmap'
    };
  }

  markGoogleMapsLoaded(): void {
    this.googleMapsLoadedSubject.next(true);
  }

  // ------------------------------------------------------------------
  // LOCATION MANAGEMENT
  // ------------------------------------------------------------------
  setMapLocations(locations: MapLocation[]): void {
    this.mapLocationsSubject.next(locations);
  }

  getMapLocations(): MapLocation[] {
    return this.mapLocationsSubject.getValue();
  }

  upsertLocation(location: MapLocation): void {
    const current = this.mapLocationsSubject.getValue();
    const idx = current.findIndex(l => l.uuid === location.uuid);
    if (idx >= 0) current[idx] = location;
    else current.push(location);
    this.mapLocationsSubject.next([...current]);
  }

  deleteLocation(uuid: string): void {
    this.mapLocationsSubject.next(
        this.mapLocationsSubject.getValue().filter(l => l.uuid !== uuid)
    );
  }

  createLocationFromEntity(entity: any, type: MapLocation['type']): MapLocation {
    return {
      uuid: entity.uuid ?? crypto.randomUUID(),
      name: entity.nameOfAgroprocessor ?? entity.name ?? 'Unnamed',
      type,
      district:
          typeof entity.district === 'string'
              ? entity.district
              : entity.district?.name ?? 'Unknown',
      address: entity.address ?? '',
      latitude: entity.gps?.lat ?? entity.gpsCoordinates?.latitude,
      longitude: entity.gps?.lng ?? entity.gpsCoordinates?.longitude,
      status: entity.status ?? 'active',
      area: entity.area ?? entity.farmSize ?? null,
      metadata: entity
    };
  }

  // Belize district geometries (for overlay)
  getBelizeDistricts(): any[] {
    return [
      { name: 'Belize', color: '#2a9d8f' },
      { name: 'Cayo', color: '#e9c46a' },
      { name: 'Corozal', color: '#f4a261' },
      { name: 'Orange Walk', color: '#e76f51' },
      { name: 'Stann Creek', color: '#264653' },
      { name: 'Toledo', color: '#457b9d' }
    ];
  }
}
