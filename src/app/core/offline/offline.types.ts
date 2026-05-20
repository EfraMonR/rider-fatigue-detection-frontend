import { AnalysisResult } from '../../features/analysis/analysis.types';

export interface ManualInputPayload {
  series: { timestamp: string; bpm: number }[];
  lat?: number;
  lon?: number;
  tags?: string[];
}

export interface FileUploadPayload {
  filename: string;
  file_base64: string;
  lat?: number;
  lon?: number;
  tags?: string[];
}

export interface SyncItem {
  id: string;
  type: 'manual_input' | 'file_upload';
  endpoint: '/analysis/manual-input' | '/analysis/upload-file';
  payload: ManualInputPayload | FileUploadPayload;
  status: 'pending' | 'failed';
  error_code?: string;
  created_at: string;
  retry_count: number;
  local_result?: AnalysisResult;
}

export interface ModelParams {
  version: string;
  scaler: { mean: number; std: number };
  kmeans: {
    n_clusters: number;
    centers: number[][];
    cluster_order_asc: number[];
  };
  stress_thresholds: { moderate: number; high: number };
  exported_at: string;
}
