import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-traffic-light',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tl-housing" [attr.aria-label]="ariaLabel" role="img">
      <div class="tl-light red"    [class.active]="color === 'Red'"></div>
      <div class="tl-light yellow" [class.active]="color === 'Yellow'"></div>
      <div class="tl-light green"  [class.active]="color === 'Green'"></div>
      @if (isOffline) { <span class="tl-offline">offline</span> }
    </div>
    <span class="sr-only">{{ ariaLabel }}</span>
  `,
  styles: [`
    :host { display: inline-block; }
    .tl-housing {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      background: #1a1a1a;
      border-radius: 16px;
      padding: 12px 10px;
      width: 56px;
    }
    .tl-light {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      opacity: 0.15;
      transition: opacity 0.3s, box-shadow 0.3s;
    }
    .tl-light.red    { background: #eb445a; }
    .tl-light.yellow { background: #ffc409; }
    .tl-light.green  { background: #2dd36f; }
    .tl-light.red.active    { opacity: 1; box-shadow: 0 0 14px #eb445a88; }
    .tl-light.yellow.active { opacity: 1; box-shadow: 0 0 14px #ffc40988; }
    .tl-light.green.active  { opacity: 1; box-shadow: 0 0 14px #2dd36f88; }
    .tl-offline {
      font-size: 9px;
      color: var(--ion-color-medium);
      letter-spacing: 0.5px;
      text-transform: uppercase;
      margin-top: 2px;
    }
  `],
})
export class TrafficLightComponent {
  @Input() color: 'Green' | 'Yellow' | 'Red' = 'Green';
  @Input() isOffline = false;

  get ariaLabel(): string {
    return {
      Green:  'Semáforo verde — Apto para conducir',
      Yellow: 'Semáforo amarillo — Conducir con precaución',
      Red:    'Semáforo rojo — No apto para conducir',
    }[this.color];
  }
}
