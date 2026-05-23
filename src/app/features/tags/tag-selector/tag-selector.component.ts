import { Component, Input, Output, EventEmitter, OnInit, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { IonChip, IonLabel } from '@ionic/angular/standalone';
import { ProfileService } from '../../profile/profile.service';
import { UserTag } from '../../profile/profile.types';

@Component({
  selector: 'app-tag-selector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonChip, IonLabel],
  template: `
    <div class="tag-selector">
      @if (tags().length) {
        <p class="selector-label">Etiquetas</p>
        <div class="chips-row">
          @for (tag of tags(); track tag.id) {
            <ion-chip
              [color]="selectedTagIds.includes(tag.id) ? 'primary' : 'default'"
              (click)="toggle(tag.id)"
              [attr.aria-pressed]="selectedTagIds.includes(tag.id)"
              [attr.aria-label]="'Etiqueta ' + tag.name">
              <ion-label>{{ tag.name }}</ion-label>
            </ion-chip>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .tag-selector { margin: 8px 0; }
    .selector-label { font-size: 13px; color: var(--ion-color-medium); margin: 0 0 6px; }
    .chips-row { display: flex; flex-wrap: wrap; gap: 4px; }
  `],
})
export class TagSelectorComponent implements OnInit {
  private readonly profileService = inject(ProfileService);

  @Input() selectedTagIds: string[] = [];
  @Output() selectionChange = new EventEmitter<string[]>();

  readonly tags = signal<UserTag[]>([]);

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    try {
      this.tags.set(await this.profileService.getTags());
    } catch {
      // silently fail — tags are optional in analysis submission
    }
  }

  toggle(id: string): void {
    const updated = this.selectedTagIds.includes(id)
      ? this.selectedTagIds.filter(t => t !== id)
      : [...this.selectedTagIds, id];
    this.selectionChange.emit(updated);
  }
}
