import { Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
import { RoleGuard } from './guards/role.guard';
import { LoginComponent } from './components/auth/login/login.component';
import { UnauthorizedComponent } from './components/auth/unauthorized/unauthorized.component';
import { AgroprocessorsComponent } from './modules/agroprocessors/agroprocessors.component';
import { AgroprocessorsDashboardComponent } from './modules/agroprocessors/agroprocessors-dashboard.component';
import { AgroprocessorsViewComponent } from './modules/agroprocessors/agroprocessors-view.component';
import { AgroprocessorsEditComponent } from './modules/agroprocessors/agroprocessors-edit.component';
import { AgroprocessorsReportsComponent } from './modules/agroprocessors/agroprocessors-reports.component';
import { NurseryComponent } from './modules/nursery/nursery.component';
import { NurseryDashboardComponent } from './modules/nursery/nursery-dashboard.component';
import { NurseryViewComponent } from './modules/nursery/nursery-view.component';
import { NurseryEditComponent } from './modules/nursery/nursery-edit.component';
import { NurseryReportsComponent } from './modules/nursery/nursery-reports.component';
import { ProductsComponent } from './modules/products/products.component';
import { ProductsDashboardComponent } from './modules/products/products-dashboard.component';
import { PlantRegistryComponent } from './modules/plant-registry/plant-registry.component';
import { PlantRegistryViewComponent } from './modules/plant-registry/plant-registry-view.component';
import { PlantRegistryEditComponent } from './modules/plant-registry/plant-registry-edit.component';
import { PlantRelationshipsComponent } from './modules/plant-registry/plant-relationships.component';
import { PlantRegistryDashboardComponent } from './modules/plant-registry/plant-registry-dashboard.component';
import { PlantVarietyViewComponent } from './modules/plant-registry/plant-variety-view.component';
import { PlantVarietyEditComponent } from './modules/plant-registry/plant-variety-edit.component';
import { ProducedPlantsComponent } from './modules/nursery/produced-plants.component';
import { CostOfProductionComponent } from './modules/cost-of-production/cost-of-production.component';
import { CostOfProductionDashboardComponent } from './modules/cost-of-production/cost-of-production-dashboard.component';
import { CostOfProductionViewComponent } from './modules/cost-of-production/cost-of-production-view.component';
import { CostOfProductionSummaryComponent } from './modules/cost-of-production/cost-of-production-summary.component';
import { CostOfProductionReportsComponent } from './modules/cost-of-production/cost-of-production-reports.component';
// import { PolygonManagementComponent } from './modules/polygon-management/polygon-management.component';
import { LocationViewerComponent } from './modules/location-viewer/location-viewer.component';
import { ProfileComponent } from './components/auth/profile/profile.component';
import { SettingsComponent } from './components/auth/settings/settings.component';
import { HelpComponent } from './components/auth/help/help.component';
import { MapsLauncherComponent } from './components/shared/maps-launcher/maps-launcher.component';
import { PlantRegistryReportsComponent } from './modules/plant-registry/plant-registry-reports.component';
import { ProductsReportsComponent } from './modules/products/products-reports.component';
import { ProductsHelpComponent } from './modules/products/products-help.component';
import { AgroprocessorsHelpComponent } from './modules/agroprocessors/agroprocessors-help.component';
import { NurseryHelpComponent } from './modules/nursery/nursery-help.component';
import { MapsHelpComponent } from './components/shared/maps-help/maps-help.component';
import { CostOfProductionHelpComponent } from './modules/cost-of-production/cost-of-production-help.component';
import { PlantRegistryHelpComponent } from './modules/plant-registry/plant-registry-help.component';
import { AsaComponent } from './modules/asa/asa.component';
import { AsaDashboardComponent } from './modules/asa/asa-dashboard.component';
import { AsaViewComponent } from './modules/asa/asa-view.component';
import { AsaEditComponent } from './modules/asa/asa-edit.component';
import { AsaReportsComponent } from './modules/asa/asa-reports.component';
import { AsaHelpComponent } from './modules/asa/asa-help.component';
import { ProductViewComponent } from './modules/products/product-view.component';
import { CostOfProductionEditComponent } from './modules/cost-of-production/cost-of-production-edit.component';
import { CopTemplateListComponent } from './modules/cost-of-production/cop-template-list.component';
import { CopTemplateEditComponent } from './modules/cost-of-production/cop-template-edit.component';
import { CopTemplateViewComponent } from './modules/cost-of-production/cop-template-view.component';
import { ProductsEditComponent } from './modules/products/products-edit.component';



export const routes: Routes = [
  // Public routes
  { path: 'login', component: LoginComponent, data: { breadcrumb: 'Login' } },
  { path: 'unauthorized', component: UnauthorizedComponent, data: { breadcrumb: 'Unauthorized' } },
  
  // Profile routes - accessible when authenticated
  { path: 'profile', component: ProfileComponent, canActivate: [AuthGuard], data: { breadcrumb: 'My Profile' } },
  { path: 'settings', component: SettingsComponent, data: { breadcrumb: 'Settings' } },
  { path: 'help', component: HelpComponent, data: { breadcrumb: 'Help & Support' } },
  
  
  // Agroprocessors module
  { path: 'agroprocessors', redirectTo: '/agroprocessors/dashboard', pathMatch: 'full', data: { breadcrumb: 'Agroprocessors' } },
  { path: 'agroprocessors/list', component: AgroprocessorsComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Agroprocessors List' } },
  { path: 'agroprocessors/dashboard', component: AgroprocessorsDashboardComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Agroprocessors Dashboard' } },
  { path: 'agroprocessors/view/:uuid', component: AgroprocessorsViewComponent, canActivate: [AuthGuard], data: { breadcrumb: 'View Agroprocessor' } },
  { path: 'agroprocessors/edit/:uuid', component: AgroprocessorsEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_EDIT_Agroprocessor'], breadcrumb: 'Edit Agroprocessor' } },
  { path: 'agroprocessors/create', component: AgroprocessorsEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_CREATE_Agroprocessor'], breadcrumb: 'Create Agroprocessor' } },
  { path: 'agroprocessors/reports', component: AgroprocessorsReportsComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Agroprocessors Reports' } },
  
  // Nursery module
  { path: 'nursery', redirectTo: '/nursery/dashboard', pathMatch: 'full', data: { breadcrumb: 'Nurseries' } },
  { path: 'nursery/list', component: NurseryComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Nurseries List' } },
  { path: 'nursery/dashboard', component: NurseryDashboardComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Nurseries Dashboard' } },
  { path: 'nursery/view/:uuid', component: NurseryViewComponent, canActivate: [AuthGuard], data: { breadcrumb: 'View Nursery' } },
  { path: 'nursery/edit/:uuid', component: NurseryEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_EDIT_Nursery'], breadcrumb: 'Edit Nursery' } },
  { path: 'nursery/create', component: NurseryEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_CREATE_Nursery'], breadcrumb: 'Create Nursery' } },
  { path: 'nursery/produced-plants', component: ProducedPlantsComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Plant Production' } },
  { path: 'nursery/reports', component: NurseryReportsComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Nursery Reports' } },
  
  // Products module
  { path: 'products', redirectTo: '/products/dashboard', pathMatch: 'full', data: { breadcrumb: 'Products' } },
  { path: 'products/dashboard', component: ProductsDashboardComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Products Dashboard' } },
  { path: 'products/list', component: ProductsComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Products List' } },
  { path: 'products/view/:uuid', component: ProductViewComponent, canActivate: [AuthGuard], data: { breadcrumb: 'View Product' } },
  { path: 'products/create', component: ProductsEditComponent, canActivate: [AuthGuard, RoleGuard], data: { roles: ['ROLE_CREATE_Product'] }},
  { path: 'products/edit/:uuid', component: ProductsEditComponent, canActivate: [AuthGuard, RoleGuard], data: { roles: ['ROLE_EDIT_Product'] }},
  { path: 'products/reports', component: ProductsReportsComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Products Reports' } },
  { path: 'products/help', component: ProductsHelpComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Products Help' } },
  
  // Agroprocessors help
  { path: 'agroprocessors/help', component: AgroprocessorsHelpComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Agroprocessors Help' } },
  
  // Nursery help
  { path: 'nursery/help', component: NurseryHelpComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Nursery Help' } },
  
  // Cost of production help
  { path: 'cost-of-production/help', component: CostOfProductionHelpComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Cost of Production Help' } },
  
  // Plant registry help
  { path: 'plant-species/help', component: PlantRegistryHelpComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Plant Registry Help' } },
  
  // Plant registry module
  { path: 'plant-species', redirectTo: '/plant-species/list', pathMatch: 'full', data: { breadcrumb: 'Plant Species' } },
  { path: 'plant-species/list', component: PlantRegistryComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_Plant'], breadcrumb: 'Species List' } },
  { path: 'plant-species/view/:uuid', component: PlantRegistryViewComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_Plant'], breadcrumb: 'View Species' } },
  { path: 'plant-species/edit/:uuid', component: PlantRegistryEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_EDIT_Plant'], breadcrumb: 'Edit Species' } },
  { path: 'plant-species/create', component: PlantRegistryEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_CREATE_Plant'], breadcrumb: 'Create Species' } },
  { path: 'plant-species/dashboard', component: PlantRegistryDashboardComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_Plant'], breadcrumb: 'Species Dashboard' } },
  { path: 'plant-species/relationships', component: PlantRelationshipsComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_Plant'], breadcrumb: 'Species Relationships' } },
  { path: 'plant-species/reports', component: PlantRegistryReportsComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_Plant'], breadcrumb: 'Plant Species Reports' } },
  
  // Plant varieties module
  { path: 'plant-varieties/view/:uuid', component: PlantVarietyViewComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_Plant'], breadcrumb: 'View Variety' } },
  { path: 'plant-varieties/edit/:uuid', component: PlantVarietyEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_EDIT_Plant'], breadcrumb: 'Edit Variety' } },
  { path: 'plant-varieties/create/:speciesId', component: PlantVarietyEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_CREATE_Plant'], breadcrumb: 'Create Variety' } },
  
  // Cost of production module
  { path: 'cost-of-production', redirectTo: '/cost-of-production/dashboard', pathMatch: 'full', data: { breadcrumb: 'Cost of Production' } },
  { path: 'cost-of-production/dashboard', component: CostOfProductionDashboardComponent, canActivate: [AuthGuard], data: { breadcrumb: 'COP Dashboard' } },
  { path: 'cost-of-production/list', component: CostOfProductionComponent, canActivate: [AuthGuard], data: { breadcrumb: 'COP Records' } },
  { path: 'cost-of-production/view/:uuid', component: CostOfProductionViewComponent, canActivate: [AuthGuard], data: { breadcrumb: 'View COP Record' } },
  { path: 'cost-of-production/summary/:uuid', component: CostOfProductionSummaryComponent, canActivate: [AuthGuard], data: { breadcrumb: 'COP Summary' } },
  { path: 'cost-of-production/create', component: CostOfProductionEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_CREATE_COP'], breadcrumb: 'Create COP Record' } },
  { path: 'cost-of-production/edit/:uuid', component: CostOfProductionEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_EDIT_COP'], breadcrumb: 'Edit COP Record' } },

  { path: 'cost-of-production/reports', component: CostOfProductionReportsComponent, canActivate: [AuthGuard], data: { breadcrumb: 'COP Reports' } },


  // Maps and data visualizations
  { path: 'maps', redirectTo: '/maps-launcher', pathMatch: 'full', data: { breadcrumb: 'Maps' } },
  { path: 'maps-launcher', component: MapsLauncherComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_DataVisualizations'], breadcrumb: 'Maps' } },
  { path: 'maps/help', component: MapsHelpComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_DataVisualizations'], breadcrumb: 'Maps Help' } },
  { path: 'location-viewer', component: LocationViewerComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_DataVisualizations'], breadcrumb: 'Location Viewer' } },
  // { path: 'polygon-management', component: PolygonManagementComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_VIEW_DataVisualizations'], breadcrumb: 'Polygon Management' } },

    // ASA routes
  { path: 'asa', redirectTo: '/asa/dashboard', pathMatch: 'full', data: { breadcrumb: 'Agri Inputs' } },
  { path: 'asa/list', component: AsaComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Agri Inputs List' } },
  { path: 'asa/dashboard', component: AsaDashboardComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Agri Inputs Dashboard' } },
  { path: 'asa/view/:uuid', component: AsaViewComponent, canActivate: [AuthGuard], data: { breadcrumb: 'View Agri Input' } },
  { path: 'asa/edit/:uuid', component: AsaEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_EDIT_AgriInput'], breadcrumb: 'Edit Agri Input' } },
  { path: 'asa/create', component: AsaEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_CREATE_AgriInput'], breadcrumb: 'Create Agri Input' } },
  { path: 'asa/reports', component: AsaReportsComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Agri Inputs Reports' } },
  { path: 'asa/help', component: AsaHelpComponent, canActivate: [AuthGuard], data: { breadcrumb: 'Agri Inputs Help' } },

  // COP Templates
  { path: 'cost-of-production/templates', component: CopTemplateListComponent, canActivate: [AuthGuard], data: { breadcrumb: 'COP Templates' } },
  { path: 'cost-of-production/templates/view/:uuid', component: CopTemplateViewComponent, canActivate: [AuthGuard], data: { breadcrumb: 'View Template' } },

  { path: 'cost-of-production/templates/create', component: CopTemplateEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_CREATE_COP'], breadcrumb: 'Create Template' } },
  { path: 'cost-of-production/templates/edit/:uuid', component: CopTemplateEditComponent, canActivate: [AuthGuard, RoleGuard], data: { permissions: ['ROLE_EDIT_COP'], breadcrumb: 'Edit Template' } },


  // Fallback
  { path: '**', redirectTo: '/agroprocessors/dashboard' }
];
