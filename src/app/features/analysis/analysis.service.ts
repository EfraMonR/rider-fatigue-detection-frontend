import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/http/api.service';
import { AnalysisResult, ManualInputRequest } from './analysis.types';

@Injectable({ providedIn: 'root' })
export class AnalysisService {
  private readonly api = inject(ApiService);

  uploadFile(
    file: File,
    options: { lat?: number; lon?: number; tags?: string[]; bpm_column?: string } = {},
  ): Promise<AnalysisResult> {
    const form = new FormData();
    form.append('file', file);
    if (options.lat  != null) form.append('lat',        String(options.lat));
    if (options.lon  != null) form.append('lon',        String(options.lon));
    if (options.bpm_column)   form.append('bpm_column', options.bpm_column);
    if (options.tags?.length) form.append('tags',       options.tags.join(','));
    return firstValueFrom(this.api.postForm<AnalysisResult>('/analysis/upload-file', form));
  }

  manualInput(payload: ManualInputRequest): Promise<AnalysisResult> {
    return firstValueFrom(this.api.post<AnalysisResult>('/analysis/manual-input', payload));
  }
}
