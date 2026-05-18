import { Injectable, inject, signal } from '@angular/core';
import { PreferencesService } from '../native/preferences.service';

const THEME_KEY = 'app-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly prefs = inject(PreferencesService);

  readonly isDark = signal(false);

  async init(): Promise<void> {
    const saved = await this.prefs.get<string>(THEME_KEY);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = saved !== null ? saved === 'dark' : prefersDark;
    this.apply(dark);
  }

  async toggle(): Promise<void> {
    this.apply(!this.isDark());
    await this.prefs.set(THEME_KEY, this.isDark() ? 'dark' : 'light');
  }

  private apply(dark: boolean): void {
    this.isDark.set(dark);
    document.body.classList.toggle('dark', dark);
  }
}
