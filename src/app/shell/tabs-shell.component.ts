import { Component, ChangeDetectionStrategy } from '@angular/core';
import {
  IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  homeOutline, pulseOutline, timeOutline, statsChartOutline, personOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-tabs-shell',
  templateUrl: 'tabs-shell.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsShellComponent {
  constructor() {
    addIcons({ homeOutline, pulseOutline, timeOutline, statsChartOutline, personOutline });
  }
}
