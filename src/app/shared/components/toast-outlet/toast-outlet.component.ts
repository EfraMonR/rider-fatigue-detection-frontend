import { Component, OnInit, inject } from '@angular/core';
import { ToastController } from '@ionic/angular/standalone';
import { NotificationService, ToastMessage } from '../../../core/notifications/notification.service';

const COLOR_MAP: Record<string, string> = {
  success: 'success',
  error:   'danger',
  warning: 'warning',
  info:    'primary',
};

@Component({
  selector: 'app-toast-outlet',
  template: '',
  standalone: true,
})
export class ToastOutletComponent implements OnInit {
  private readonly notify  = inject(NotificationService);
  private readonly toastCtrl = inject(ToastController);

  ngOnInit(): void {
    this.notify.toast$.subscribe(msg => this.show(msg));
  }

  private async show(msg: ToastMessage): Promise<void> {
    const toast = await this.toastCtrl.create({
      message:  msg.text,
      duration: msg.duration ?? 3000,
      color:    COLOR_MAP[msg.type] ?? 'primary',
      position: 'top',
      buttons:  [{ icon: 'close', role: 'cancel' }],
    });
    await toast.present();
  }
}
