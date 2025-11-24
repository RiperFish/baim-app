import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { PlantApiService } from '../../services/plant.service';
import { PlantVariety, PlantSpecies } from '../../models/plant.model';
import { ConfirmationService } from '../../services/confirmation.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-plant-variety-view',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="dashboard-content-container" *ngIf="variety">
      <div class="page-header">
        <div class="page-title">
          <h1>{{ variety.varietyName || variety.commonName }}</h1>
          <p class="page-subtitle">Plant Variety Details</p>
        </div>
        <div class="header-actions">
          <a *ngIf="canEditVariety()" [routerLink]="['/plant-varieties/edit', variety.uuid]" class="btn btn-primary">
            <i class="fas fa-edit"></i>
            Edit Details
          </a>
          <a [routerLink]="['/plant-species/view', parentSpecies.uuid]" class="btn btn-secondary" *ngIf="parentSpecies">
            <i class="fas fa-arrow-up"></i>
            Back to {{ parentSpecies.commonName }}
          </a>
          <a routerLink="/plant-species/list" class="btn btn-secondary">
            <i class="fas fa-arrow-left"></i>
            Back to List
          </a>
        </div>
      </div>

      <div class="details-grid">
        <div class="detail-section">
          <div class="section-header">
            <h3><div class="section-header-icon"><i class="fas fa-dna"></i></div> Basic Information</h3>
          </div>
          <div class="detail-content">
            <div class="detail-row">
              <label>Common Name:</label>
              <span>{{ variety.commonName }}</span>
            </div>
            <div class="detail-row">
              <label>Variety Name:</label>
              <span>{{ variety.varietyName || 'Not specified' }}</span>
            </div>
            <div class="detail-row">
              <label>Scientific Name:</label>
              <span class="scientific-name">{{ variety.scientificName || 'Not specified' }}</span>
            </div>
            <div class="detail-row">
              <label>Family:</label>
              <span>{{ variety.family || 'Not specified' }}</span>
            </div>
            <div class="detail-row">
              <label>Category:</label>
              <span class="category-badge" [class]="'category-' + (variety.category || 'other').toLowerCase()">
                {{ variety.category ? getCategoryDisplayName(variety.category) : 'Not specified' }}
              </span>
            </div>
          </div>
        </div>

        <div class="detail-section">
          <div class="section-header">
            <h3><div class="section-header-icon"><i class="fas fa-seedling"></i></div> Growing Information</h3>
          </div>
          <div class="detail-content">
            <div class="detail-row">
              <label>Propagation Method:</label>
              <span>{{ variety.propagationMethod ? getPropagationMethodDisplayName(variety.propagationMethod) : 'Not specified' }}</span>
            </div>
            <div class="detail-row" *ngIf="variety.maturityDays">
              <label>Maturity Days:</label>
              <span class="maturity-highlight">{{ variety.maturityDays }} days</span>
            </div>
            <div class="detail-row" *ngIf="variety.averageYieldKg">
              <label>Average Yield:</label>
              <span class="yield-highlight">{{ variety.averageYieldKg }} kg</span>
            </div>
            <div class="detail-row" *ngIf="variety.climate">
              <label>Climate:</label>
              <span>{{ variety.climate }}</span>
            </div>
            <div class="detail-row" *ngIf="variety.soil">
              <label>Soil Requirements:</label>
              <span>{{ variety.soil }}</span>
            </div>
            <div class="detail-row" *ngIf="variety.characteristics">
              <label>Characteristics:</label>
              <span>{{ variety.characteristics }}</span>
            </div>
            <div class="detail-row" *ngIf="variety.uses">
              <label>Uses:</label>
              <span>{{ variety.uses }}</span>
            </div>
          </div>
        </div>

        <div class="detail-section">
          <div class="section-header">
            <h3><div class="section-header-icon"><i class="fas fa-flag"></i></div> Classification & Flags</h3>
          </div>
          <div class="detail-content">
            <div class="detail-row">
              <label>Status:</label>
              <span 
                class="badge"
                [class.badge-success]="variety.isActive"
                [class.badge-danger]="!variety.isActive">
                {{ variety.isActive ? 'Active' : 'Inactive' }}
              </span>
            </div>
            <div class="detail-row">
              <label>Plant Priority:</label>
              <span>
                <i class="fas fa-star" [style.color]="variety.plantPriority ? '#ffc107' : '#e0e0e0'"></i>
                {{ variety.plantPriority ? 'High Priority' : 'Normal Priority' }}
              </span>
            </div>
            <div class="detail-row">
              <label>Market Plant:</label>
              <span>
                <i class="fas fa-check-circle" [style.color]="variety.marketPlant ? '#4caf50' : '#e0e0e0'"></i>
                {{ variety.marketPlant ? 'Marketable' : 'Not Marketable' }}
              </span>
            </div>
          </div>
        </div>

        <div class="detail-section" *ngIf="variety.description">
          <div class="section-header">
            <h3><i class="fas fa-file-text"></i> Description</h3>
          </div>
          <div class="detail-content">
            <p class="description-text">{{ variety.description }}</p>
          </div>
        </div>
      </div>

      <!-- Parent Species Section -->
      <section class="parent-species-section" *ngIf="parentSpecies">
        <div class="detail-section">
          <div class="section-header">
            <h3><div class="section-header-icon"><i class="fas fa-sitemap"></i></div> Parent Species</h3>
          </div>
          <div class="detail-content">
            <div class="parent-species-card">
              <div class="parent-info">
                <h4>{{ parentSpecies.commonName }}</h4>
                <p class="scientific-name" *ngIf="parentSpecies.scientificName">{{ parentSpecies.scientificName }}</p>
                <div class="parent-meta">
                  <span class="category-badge" [class]="'category-' + (parentSpecies.category || 'other').toLowerCase()">
                    {{ parentSpecies.category ? getCategoryDisplayName(parentSpecies.category) : 'No Category' }}
                  </span>
                  <span *ngIf="parentSpecies.family" class="family-tag">{{ parentSpecies.family }}</span>
                </div>
              </div>
              <div class="parent-actions">
                <a [routerLink]="['/plant-species/view', parentSpecies.uuid]" class="btn btn-primary">
                  <i class="fas fa-eye"></i>
                  View Parent Species
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="system-info">
        <div class="detail-section">
          <div class="section-header">
            <h3><div class="section-header-icon"><i class="fas fa-clock"></i></div> System Information</h3>
          </div>
          <div class="detail-content">
            <div class="detail-row" *ngIf="variety.createdDate">
              <label>Created:</label>
              <span>{{ variety.createdDate | date:'medium' }}</span>
            </div>
            <div class="detail-row" *ngIf="variety.editedDate">
              <label>Last Updated:</label>
              <span>{{ variety.editedDate | date:'medium' }}</span>
            </div>
            <div class="detail-row" *ngIf="variety.createdBy">
              <label>Created By:</label>
              <span>{{ variety.createdBy }}</span>
            </div>
            <div class="detail-row" *ngIf="variety.editedBy">
              <label>Last Edited By:</label>
              <span>{{ variety.editedBy }}</span>
            </div>
            <div class="detail-row" *ngIf="!variety.createdDate && !variety.editedDate && !variety.createdBy && !variety.editedBy">
              <span style="color: var(--text-muted); font-style: italic;">System information not available</span>
            </div>
          </div>
        </div>
      </section>

      <section class="actions-section">
        <div class="form-actions">
          <a *ngIf="canEditVariety()" [routerLink]="['/plant-varieties/edit', variety.uuid]" class="btn btn-primary">
            <i class="fas fa-edit"></i>
            Edit Variety
          </a>
          <button *ngIf="canDeleteVariety()" class="btn btn-danger" (click)="deleteVariety()">
            <i class="fas fa-trash"></i>
            Delete Variety
          </button>
          <button *ngIf="canEditVariety()" class="btn btn-secondary" (click)="updateStatus()">
            <i class="fas fa-toggle-on"></i>
            {{ variety.isActive ? 'Deactivate' : 'Activate' }}
          </button>
        </div>
      </section>
    </div>

    <div class="loading-container" *ngIf="!variety">
      <div class="spinner"></div>
      <p>Loading variety details...</p>
    </div>
  `,
  styles: [`
    .details-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
      gap: 25px;
      margin-bottom: 56px;
    }

    .detail-section {
      padding: 16px;
      background-color: var(--sidebar-gray);
      border-radius: 8px;
      border-left: 4px solid var(--primary-green);

      background: var(--card-background);
      border-radius: 8px;
      box-shadow: 0 1px 0 rgba(124, 179, 66, 0.1);
      overflow: hidden;
      border: 1px solid var(--border-light);
      border: 1.5px solid #e3e3e3;
      background: #f8fafb;
      /* box-shadow: none; */
      background: #f3ebe547;
      background: #fff;
      /* height: fit-content; */
      box-shadow: var(--shadow-light);
    }

    .section-header {
      color: #000;
      /* padding: 12px; */
      padding-bottom: 12px;
      border-bottom: 1px solid #e3e3e3;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .section-header-icon {
      width: 32px;
      height: 32px;
      border-radius: 4px;
      border: 1px solid #7cb34242;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--primary-green);
      font-size: 16px;
      flex-shrink: 0;
      background: white;
    }
    .section-header h3 {
      color: var(--text-primary);
      color: #2d2f40;
      margin: 0;
      font-size: 18px;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .detail-content {
      padding: 20px;
    }

    .detail-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 15px;
      padding-bottom: 15px;
      border-bottom: 1px solid var(--border-light);
    }

    .detail-row:last-child {
      margin-bottom: 0;
      padding-bottom: 0;
      border-bottom: none;
    }

    .detail-row label {
      font-weight: 500;
      color: var(--text-secondary);
      min-width: 140px;
      flex-shrink: 0;
      font-size: 14px;
    }

    .detail-row span {
      color: var(--text-primary);
      text-align: right;
    }

    .scientific-name {
      font-style: italic;
      color: var(--text-secondary);
    }

    .uuid-text {
      font-family: monospace;
      font-size: 12px;
      word-break: break-all;
    }

    .category-badge {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
    }

    .category-fruit {
      background-color: #ffeb3b;
      color: #f57f17;
    }

    .category-vegetable {
      background-color: #4caf50;
      color: white;
    }

    .category-ornamental {
      background-color: #e91e63;
      color: white;
    }

    .category-herb {
      background-color: #8bc34a;
      color: white;
    }

    .category-grain {
      background-color: #ff9800;
      color: white;
    }

    .category-other {
      background-color: #9e9e9e;
      color: white;
    }

    .maturity-highlight, .yield-highlight {
      font-weight: 600;
      color: var(--primary-green);
      font-size: 16px;
    }

    .description-text {
      color: var(--text-primary);
      line-height: 1.6;
      margin: 0;
    }

    .system-info, .actions-section {
      margin-bottom: 30px;
    }

    .actions-section {
      text-align: center;
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 50vh;
      color: var(--text-secondary);
    }

    .spinner {
      width: 40px;
      height: 40px;
      border: 4px solid var(--border-light);
      border-top: 4px solid var(--primary-green);
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin-bottom: 20px;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }

    .badge {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
    }

    .badge-success {
      background-color: #d4edda;
      color: #155724;
    }

    .badge-danger {
      background-color: #f8d7da;
      color: #721c24;
    }

    .parent-species-section {
      margin-bottom: 56px;
    }

    .parent-species-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px;
      background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
      border-radius: 8px;
    }

    .parent-info {
      flex: 1;
    }

    .parent-info h4 {
      color: var(--text-primary);
      font-size: 18px;
      font-weight: 600;
      margin-bottom: 8px;
    }

    .parent-meta {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 8px;
    }

    .parent-actions {
      flex-shrink: 0;
    }

    .family-tag {
      background-color: var(--sidebar-gray);
      color: var(--text-secondary);
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 500;
    }

    @media (max-width: 768px) {
      .view-container {
        margin-left: 0;
        padding: 20px;
        margin-top: 50px;
      }

      .page-header {
        flex-direction: column;
        gap: 20px;
        align-items: stretch;
      }

      .header-actions {
        justify-content: center;
      }

      .details-grid {
        grid-template-columns: 1fr;
      }

      .detail-row {
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
      }

      .detail-row span {
        text-align: left;
      }

      .action-buttons {
        flex-direction: column;
      }

       .parent-species-card {
         flex-direction: column;
         gap: 15px;
         align-items: stretch;
         text-align: center;
       }
    }
  `]
})
export class PlantVarietyViewComponent implements OnInit, OnDestroy {
  variety: PlantVariety | null = null;
  parentSpecies: PlantSpecies | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private plantService: PlantApiService,
    private confirmationService: ConfirmationService,
    private toastService: ToastService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    const uuid = this.route.snapshot.paramMap.get('uuid');
    if (uuid) {
      // Check view permission
      if (!this.canViewVariety()) {
        this.toastService.error('Access Denied', 'You do not have permission to view plant variety details');
        this.router.navigate(['/plant-species/list']);
        return;
      }
      this.loadVariety(uuid);
    }
  }

  ngOnDestroy() {
    // Cleanup if needed
  }

  private loadVariety(uuid: string) {
    // The id parameter should be a UUID from the router
    this.plantService.getVarietyByUuid(uuid).subscribe({
      next: (variety) => {
        this.variety = variety;
        if (variety.speciesUuid) {
          this.loadParentSpecies(variety.speciesUuid);
        }
      },
      error: (error) => {
        // If UUID fails, try numeric ID
        console.error('Error loading variety:', error);
        this.variety = null;
        this.toastService.error('Error', 'Failed to load plant variety details');
      }
    });
  }

  private loadParentSpecies(speciesUuid: string) {
    this.plantService.getSpeciesByUuid(speciesUuid).subscribe({
      next: (species) => {
        this.parentSpecies = species;
      },
      error: (error) => {
        console.error('Error loading parent species:', error);
        this.parentSpecies = null;
        this.parentSpecies = null;
      }
    });
  }

  deleteVariety() {
    if (this.variety) {
      const name = this.variety.varietyName || this.variety.commonName;
      this.confirmationService.confirmDelete(name).then(confirmed => {
        if (confirmed && this.variety) {
          this.plantService.deleteVariety(this.variety.uuid!).subscribe({
            next: () => {
              this.toastService.success('Success', 'Plant variety deleted successfully');
              if (this.parentSpecies) {
                this.router.navigate(['/plant-species/view', this.parentSpecies.uuid]);
              } else {
                this.router.navigate(['/plant-species/list']);
              }
            },
            error: (error) => {
              console.error('Error deleting variety:', error);
              this.toastService.error('Error', 'Failed to delete plant variety');
            }
          });
        }
      });
    }
  }

  updateStatus() {
    if (this.variety) {
      const newStatus = !this.variety.isActive;
      const action = newStatus ? 'activate' : 'deactivate';
      this.confirmationService.confirmAction(
        'Update Status',
        `Are you sure you want to ${action} this plant variety?`,
        'warning'
      ).then(confirmed => {
        if (confirmed && this.variety) {
          this.plantService.updateVariety(this.variety.uuid!, { isActive: newStatus }).subscribe({
            next: (updated) => {
              this.variety = updated;
              this.toastService.info('Status Updated', `Plant variety ${action}d successfully`);
            },
            error: (error) => {
              console.error('Error updating status:', error);
              this.toastService.error('Error', 'Failed to update status');
            }
          });
        }
      });
    }
  }

  getCategoryDisplayName(category: string): string {
    return this.plantService.getCategoryDisplayName(category);
  }

  getPropagationMethodDisplayName(method: string): string {
    return this.plantService.getPropagationMethodDisplayName(method);
  }

  // Permission check methods
  canViewVariety(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Plant');
  }

  canEditVariety(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Plant');
  }

  canDeleteVariety(): boolean {
    return this.authService.hasPermission('ROLE_DELETE_Plant');
  }
}