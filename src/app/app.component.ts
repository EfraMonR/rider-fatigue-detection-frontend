import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { AuthService } from './core/auth/auth.service';
import { NetworkStatusService } from './core/offline/network-status.service';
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
  private readonly auth    = inject(AuthService);
  private readonly network = inject(NetworkStatusService);
  private readonly theme   = inject(ThemeService);
  private readonly router  = inject(Router);

  async ngOnInit(): Promise<void> {
    await this.theme.init();
    await this.initStatusBar();

    const isOnline = await this.network.checkInitialConnectivity();

    if (isOnline) {
      const refreshed = await this.auth.refresh();
      if (refreshed) {
        await this.auth.loadProfile();
        const target = this.auth.profileStatus() === 'new' ? '/onboarding' : '/tabs/dashboard';
        await this.router.navigateByUrl(target, { replaceUrl: true });
      } else {
        await this.router.navigateByUrl('/login', { replaceUrl: true });
      }
    } else {
      await this.router.navigateByUrl('/offline-dashboard', { replaceUrl: true });
    }

    await SplashScreen.hide().catch(() => { /* web no-op */ });
  }

  private async initStatusBar(): Promise<void> {
    try {
      await StatusBar.setStyle({ style: this.theme.isDark() ? Style.Dark : Style.Light });
      await StatusBar.setOverlaysWebView({ overlay: false });
    } catch { /* web no-op */ }
  }
}
