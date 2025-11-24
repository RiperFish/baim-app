import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { GoogleMapComponent } from '../../components/shared/google-map/google-map.component';
import { MapsService, MapLocation } from '../../services/maps.service';
import { AgroprocessorService } from '../../services/agroprocessor.service';
import { NurseryService } from '../../services/nursery.service';
import { CostOfProductionService } from '../../services/cost-of-production.service';
import { PlantApiService } from '../../services/plant.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-location-viewer',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, GoogleMapComponent],
  templateUrl: './location-viewer.component.html',
  styleUrls: ['./location-viewer.component.css']
})
export class LocationViewerComponent implements OnInit {
  allLocations: MapLocation[] = [];
  displayedLocations: MapLocation[] = [];
  selectedLocation: MapLocation | null = null;
  
  // Filter controls
  showNurseries = true;
  showAgroprocessors = true;
  showCostOfProduction = true;
  showDistrictBoundaries = true;
  searchTerm = '';
  selectedDistrict = '';
  
  // Statistics
  nurseryCount = 0;
  agroprocessorCount = 0;
  copCount = 0;
  districtCount = 0;
  totalArea = 0;
  
  districts = ['Belize', 'Cayo', 'Corozal', 'Orange Walk', 'Stann Creek', 'Toledo'];

  constructor(
    private authService: AuthService,
    private mapsService: MapsService,
    private agroprocessorsService: AgroprocessorService,
    private nurseryService: NurseryService,
    private copService: CostOfProductionService,
    private plantService: PlantApiService,
    private toastService: ToastService
  ) {}

  ngOnInit() {
    // Check permission to view data visualizations
    if (!this.canViewDataVisualizations()) {
      this.toastService.error('Access Denied', 'You do not have permission to view data visualizations');
      return;
    }
    this.loadAllData();
  }

  loadAllData() {
    // Load agroprocessors list first to get count, then fetch full details for coordinates
    this.agroprocessorsService.getAllAgroprocessors().subscribe({
      next: (agroprocessorsList: any[]) => {
        this.agroprocessorCount = agroprocessorsList?.length || 0;
        if (!agroprocessorsList || agroprocessorsList.length === 0) {
          this.updateDisplay();
          return;
        }
        
        // Fetch full details for each agroprocessor to get GPS coordinates
        // Use forkJoin to fetch them in parallel, but in batches to avoid overwhelming the server
        const batchSize = 10;
        const batches: any[][] = [];
        for (let i = 0; i < agroprocessorsList.length; i += batchSize) {
          batches.push(agroprocessorsList.slice(i, i + batchSize));
        }

        // Process batches sequentially to avoid overwhelming the server
        let processedCount = 0;
        const processBatch = (batchIndex: number) => {
          if (batchIndex >= batches.length) {
            this.updateDisplay();
            return;
          }
          
          const batch = batches[batchIndex];
          const requests = batch.map(ap => 
            this.agroprocessorsService.getByUuid(ap.uuid).pipe(
              catchError(err => {
                console.warn('Location Viewer: Failed to fetch agroprocessor', ap.uuid, err);
                return of(null);
              })
            )
          );
          
          forkJoin(requests).subscribe({
            next: (fullAgroprocessors: any[]) => {
              fullAgroprocessors.forEach((ap, index) => {
                if (!ap) return;
                
                // Check for GPS coordinates in multiple formats
                const lat = ap?.gps?.lat ?? ap?.gpsCoordinates?.latitude ?? ap?.gpsCoordinates?.lat;
                const lng = ap?.gps?.lng ?? ap?.gpsCoordinates?.longitude ?? ap?.gpsCoordinates?.lng;
                
                // Convert to numbers if they're strings
                const latitude = lat != null ? Number(lat) : null;
                const longitude = lng != null ? Number(lng) : null;
                
                // Validate coordinates are valid numbers
                const hasValidCoords = latitude != null && 
                                      longitude != null && 
                                      !isNaN(latitude) && 
                                      !isNaN(longitude) &&
                                      latitude >= -90 && latitude <= 90 &&
                                      longitude >= -180 && longitude <= 180;
                
                if (hasValidCoords) {
                  // Create location with direct coordinate assignment
                  const location = this.mapsService.createLocationFromEntity(ap, 'agroprocessor');
                  // Override with validated coordinates
                  location.latitude = latitude;
                  location.longitude = longitude;
                  
                  this.allLocations.push(location);
                  console.log('Location Viewer: Added agroprocessor:', location.name, 'Coords:', location.latitude, location.longitude);
                } else {
                  console.log('Location Viewer: Skipped agroprocessor (no valid GPS):', ap?.nameOfAgroprocessor || ap?.name);
                }
              });
              
              processedCount += batch.length;

              // Process next batch
              processBatch(batchIndex + 1);
            },
            error: (err) => {
              console.error('Location Viewer: Error processing batch', batchIndex, err);
              // Continue with next batch even if this one fails
              processBatch(batchIndex + 1);
            }
          });
        };
        
        // Start processing batches
        processBatch(0);
      },
      error: (err) => {
        console.error('Location Viewer: Error loading agroprocessors list:', err);
        this.agroprocessorCount = 0;
        this.updateDisplay();
      }
    });

    // Load nurseries
    this.nurseryService.getAll().subscribe(nurseries => {

      nurseries.forEach((nursery: any) => {
        if (nursery.gpsCoordinates) {
          const location = this.mapsService.createLocationFromEntity(nursery, 'nursery');
          this.allLocations.push(location);
        }
      });
      
      this.nurseryCount = nurseries.length;
      this.updateDisplay();
    });

    // Load cost of production records
    this.copService.getAllCopRecords().subscribe(records => {

      records.forEach(record => {
        if (record.farmGpsCoordinates) {
          const location = this.mapsService.createLocationFromEntity({
            ...record,
            gpsCoordinates: record.farmGpsCoordinates,
            address: record.farmAddress || `Farm in ${record.district}`
          }, 'cost_of_production');
          this.allLocations.push(location);
        }
      });
      
      this.copCount = records.length;
      this.updateDisplay();
    });
  }

  updateDisplay() {

    // Apply filters
    let filteredLocations = this.allLocations.filter(location => {
      // Type filter
      const typeMatch = (
        (location.type === 'nursery' && this.showNurseries) ||
        (location.type === 'agroprocessor' && this.showAgroprocessors) ||
        (location.type === 'cost_of_production' && this.showCostOfProduction)
      );
      
      // Search filter
      const searchMatch = !this.searchTerm || 
        location.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        location.address?.toLowerCase().includes(this.searchTerm.toLowerCase());
      
      // District filter
      const districtMatch = !this.selectedDistrict || location.district === this.selectedDistrict;
      
      return typeMatch && searchMatch && districtMatch;
    });
    
    // Add district boundaries if enabled
    if (this.showDistrictBoundaries) {
      const districtBoundaries = this.mapsService.getBelizeDistricts();
      filteredLocations = [...filteredLocations, ...districtBoundaries];
    }
    
    this.displayedLocations = filteredLocations;
    

    // Calculate statistics
    this.totalArea = this.allLocations.reduce((sum, l) => sum + (l.area || 0), 0);
    
    // Calculate district count
    const districts = [...new Set(this.allLocations.map(l => l.district))];
    this.districtCount = districts.length;
  }

  onLocationSelected(location: MapLocation) {
    this.selectedLocation = location;
  }

  viewLocationDetails(location: MapLocation) {
    switch (location.type) {
      case 'nursery':
        window.open(`/nursery/view/${location.uuid}`, '_blank');
        break;
      case 'agroprocessor':
        window.open(`/agroprocessors/view/${location.uuid}`, '_blank');
        break;
      case 'cost_of_production':
        window.open(`/cost-of-production/view/${location.uuid}`, '_blank');
        break;
    }
  }

  getLocationTypeIcon(type: string): string {
    const icons = {
      nursery: 'fas fa-leaf',
      agroprocessor: 'fas fa-industry',
      cost_of_production: 'fas fa-calculator'
    };
    return icons[type as keyof typeof icons] || 'fas fa-map-marker-alt';
  }

  getLocationTypeColor(type: string): string {
    const colors = {
      nursery: '#4caf50',
      agroprocessor: '#ff9800',
      cost_of_production: '#2196f3'
    };
    return colors[type as keyof typeof colors] || '#7cb342';
  }

  getLocationTypeName(type: string): string {
    const names = {
      nursery: 'Nursery',
      agroprocessor: 'Agroprocessor',
      cost_of_production: 'Production Site'
    };
    return names[type as keyof typeof names] || 'Location';
  }

  // Permission check method
  canViewDataVisualizations(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_DataVisualizations');
  }
}