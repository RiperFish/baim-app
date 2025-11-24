export interface LoginRequest {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export interface LoginResponse {
  success: boolean;
  token: string;
  refreshToken?: string;
  user: User;
  expiresIn: number;
  message?: string;
}

export interface User {
  // uuid?: string;
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  phoneNumber?: string;
  uuid?: string;
  photoFileName?: string;
  photoFileType?: string;
  accountExpired?: boolean;
  accountLocked?: boolean;
  passwordExpired?: boolean;
  editedDate?: Date;
  role?: UserRole;
  userGroup?: {
    name: string;
  };
  permissions?: string[];
  district?: string;
  zone?: string;
  region?: string;
  department?: string;
  isActive?: boolean;
  lastLogin?: Date;
  createdDate?: Date;
  updatedAt?: Date;
}

export interface UserGroup {
  uuid?: string;
  name: string;
  description?: string;
}

export interface UserRole {
  uuid?: string;
  name: string;
  displayName: string;
  level: number;
  permissions: Permission[];
}

export interface Permission {
  uuid?: string;
  name: string;
  resource: string;
  action: string;
  description?: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  loading: boolean;
  error: string | null;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  success: boolean;
  token: string;
  refreshToken?: string;
  expiresIn: number;
  message?: string;
}

export interface LogoutResponse {
  success: boolean;
  message?: string;
}

export interface PasswordChangeRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ProfileUpdateRequest {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  department?: string;
}