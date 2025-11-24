import {
  Component, Input, Output, EventEmitter,
  OnInit, OnChanges, SimpleChanges, ElementRef, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MapsService, MapLocation, MapConfig } from '../../../services/maps.service';

@Component({
  selector: 'app-google-map',
  standalone: true,
  imports: [CommonModule],
  template: `<div #mapContainer [style.height]="height" class="google-map"></div>`,
  styles: [`.google-map{width:100%;border-radius:8px;overflow:hidden;}`]
})
export class GoogleMapComponent implements OnInit, OnChanges {
  @Input() locations: MapLocation[] = [];
  @Input() height = '400px';
  @Input() title?: string;
  @Input() showHeader = false;
  @Input() showLegend = false;
  @Input() enableDrawing = false;
  @Input() readonly = false;
  @Output() polygonCreated = new EventEmitter<any>();
  @Output() locationSelected = new EventEmitter<MapLocation>();

  @ViewChild('mapContainer', { static: true })
  mapContainer!: ElementRef<HTMLDivElement>;
  private map!: google.maps.Map;
  private markers: google.maps.Marker[] = [];

  constructor(private mapsService: MapsService) {}

  ngOnInit(): void {
    const cfg: MapConfig = this.mapsService.getDefaultConfig();
    this.map = new google.maps.Map(this.mapContainer.nativeElement, cfg);
    this.mapsService.markGoogleMapsLoaded();
    this.renderMarkers();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['locations'] && !changes['locations'].firstChange && this.map) {
      this.renderMarkers();
    }
  }

  private getMarkerIcon(location: MapLocation): google.maps.Icon | undefined {
    const colorMap: { [key: string]: string } = {
      nursery: 'green',
      agroprocessor: 'orange',
      cost_of_production: 'blue'
    };

    const color = colorMap[location.type];
    if (!color) return undefined;

    return {
      url: `https://maps.google.com/mapfiles/ms/icons/${color}-dot.png`,
      scaledSize: new google.maps.Size(40, 40),
      anchor: new google.maps.Point(20, 20)
    };
  }

  private renderMarkers(): void {
    // Clear existing markers
    this.markers.forEach(marker => marker.setMap(null));
    this.markers = [];

    // Add new markers
    if (this.locations && Array.isArray(this.locations)) {
      this.locations.forEach(location => {
        if (location && location.latitude != null && location.longitude != null) {
          const marker = new google.maps.Marker({
            position: { lat: location.latitude, lng: location.longitude },
            map: this.map,
            title: location.name,
            icon: this.getMarkerIcon(location)
          });
          marker.addListener('click', () => this.locationSelected.emit(location));
          this.markers.push(marker);
        }
      });
    }
  }
}
