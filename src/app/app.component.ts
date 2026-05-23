import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { pairwise, filter } from 'rxjs';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { AuthService } from './core/auth/auth.service';
import { NetworkStatusService } from './core/offline/network-status.service';
import { LocalInferenceService } from './core/offline/local-inference.service';
import { SyncQueueService } from './core/offline/sync-queue.service';
import { SyncOrchestratorService } from './core/offline/sync-orchestrator.service';
import { ThemeService } from './core/theme/theme.service';
import { ToastOutletComponent } from './shared/components/toast-outlet/toast-outlet.component';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: true,
  imports: [IonApp, IonRouterOutlet, ToastOutletComponent],
})
export class AppComponent implements OnInit {
  private readonly auth         = inject(AuthService);
  private readonly network      = inject(NetworkStatusService);
  private readonly theme        = inject(ThemeService);
  private readonly router       = inject(Router);
  private readonly localInfer   = inject(LocalInferenceService);
  private readonly syncQueue    = inject(SyncQueueService);
  private readonly orchestrator = inject(SyncOrchestratorService);

  async ngOnInit(): Promise<void> {
    await this.theme.init();
    await this.initStatusBar();
    this.orchestrator.start();
    await Promise.all([
      this.localInfer.loadModel(),
      this.syncQueue.init(),
    ]);

    const isOnline = await this.network.checkInitialConnectivity();
    const publicRoutes = ['/login', '/register', '/offline-dashboard'];
    const currentPath = window.location.pathname;

    if (isOnline) {
      const refreshed = await this.auth.refresh();
      if (refreshed) {
        await this.auth.loadProfile();
        // Only redirect away from public routes when already authenticated
        if (publicRoutes.some(r => currentPath.startsWith(r))) {
          const target = this.auth.hasBaseline() ? '/tabs/dashboard' : '/onboarding';
          await this.router.navigateByUrl(target, { replaceUrl: true });
        }
      } else {
        // Only force /login if the user is on a protected route
        if (!publicRoutes.some(r => currentPath.startsWith(r))) {
          await this.router.navigateByUrl('/login', { replaceUrl: true });
        }
      }
    } else {
      if (!currentPath.startsWith('/offline-dashboard')) {
        await this.router.navigateByUrl('/offline-dashboard', { replaceUrl: true });
      }
      this.network.startOfflinePoller();
      this.listenForRecovery();
    }

    await SplashScreen.hide().catch(() => { /* web no-op */ });
  }

  private listenForRecovery(): void {
    this.network.isOnline$.pipe(
      pairwise(),
      filter(([prev, curr]) => !prev && curr),
    ).subscribe(async () => {
      this.network.stopOfflinePoller();
      const refreshed = await this.auth.refresh();
      if (refreshed) {
        await this.auth.loadProfile();
        const target = this.auth.hasBaseline() ? '/tabs/dashboard' : '/onboarding';
        await this.router.navigateByUrl(target, { replaceUrl: true });
      } else {
        await this.router.navigateByUrl('/login', { replaceUrl: true });
      }
    });
  }

  private async initStatusBar(): Promise<void> {
    try {
      await StatusBar.setStyle({ style: this.theme.isDark() ? Style.Dark : Style.Light });
      await StatusBar.setOverlaysWebView({ overlay: false });
    } catch { /* web no-op */ }
  }
}
