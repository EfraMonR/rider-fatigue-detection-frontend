import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { onboardingGuard } from './core/auth/onboarding.guard';

export const routes: Routes = [
  // Public routes
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.page').then(m => m.LoginPage),
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register.page').then(m => m.RegisterPage),
  },
  {
    path: 'offline-dashboard',
    loadComponent: () => import('./features/offline/offline-dashboard.page').then(m => m.OfflineDashboardPage),
  },

  // Full-screen protected (no tabs)
  {
    path: 'onboarding',
    canActivate: [authGuard, onboardingGuard],
    loadComponent: () => import('./features/onboarding/onboarding.page').then(m => m.OnboardingPage),
  },
  {
    path: 'history/:id',
    canActivate: [authGuard, onboardingGuard],
    loadComponent: () => import('./features/history/history-detail/history-detail.page').then(m => m.HistoryDetailPage),
  },
  {
    path: 'emergency',
    canActivate: [authGuard, onboardingGuard],
    loadComponent: () => import('./features/alerts/emergency-screen/emergency-screen.page').then(m => m.EmergencyScreenPage),
  },

  // Tabs shell (authenticated)
  {
    path: 'tabs',
    canActivate: [authGuard],
    loadComponent: () => import('./shell/tabs-shell.component').then(m => m.TabsShellComponent),
    children: [
      {
        path: 'dashboard',
        canActivate: [onboardingGuard],
        loadComponent: () => import('./features/dashboard/dashboard.page').then(m => m.DashboardPage),
      },
      {
        path: 'upload',
        canActivate: [onboardingGuard],
        loadComponent: () => import('./features/upload/upload.page').then(m => m.UploadPage),
      },
      {
        path: 'history',
        canActivate: [onboardingGuard],
        loadComponent: () => import('./features/history/history-list/history-list.page').then(m => m.HistoryListPage),
      },
      {
        path: 'stats',
        canActivate: [onboardingGuard],
        loadComponent: () => import('./features/stats/stats.page').then(m => m.StatsPage),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile.page').then(m => m.ProfilePage),
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },

  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' },
];
