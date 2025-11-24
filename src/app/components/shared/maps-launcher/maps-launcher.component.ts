import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-maps-launcher',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './maps-launcher.component.html',
  styleUrls: ['./maps-launcher.component.css']
})
export class MapsLauncherComponent {
  constructor(
    private authService: AuthService,
    private toastService: ToastService
  ) {}

  canViewDataVisualizations(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_DataVisualizations');
  }
}