import { Injectable, inject } from '@angular/core';
import { FilesystemService } from '../native/filesystem.service';
import { AnalysisResult } from '../../features/analysis/analysis.types';
import { ModelParams } from './offline.types';

const MODEL_FILE = 'model-params.json';
const STRESS_LEVELS = ['Low', 'Moderate', 'High'] as const;
const RISK_BANDS: Record<string, [number, number]> = {
  Low: [0, 33], Moderate: [34, 66], High: [67, 100],
};

@Injectable({ providedIn: 'root' })
export class LocalInferenceService {
  private readonly fs = inject(FilesystemService);
  private params: ModelParams | null = null;

  async loadModel(): Promise<void> {
    if (this.params) return;
    const fromFs = await this.fs.readJson<ModelParams>(MODEL_FILE);
    if (fromFs?.version) { this.params = fromFs; return; }
    // Fallback to bundled asset
    try {
      const res = await fetch('/assets/models/model-params.json');
      this.params = await res.json() as ModelParams;
    } catch { /* model unavailable */ }
  }

  predict(series: { bpm: number }[]): AnalysisResult {
    if (!this.params) throw new Error('Model not loaded');

    const bpmMean = series.reduce((s, r) => s + r.bpm, 0) / series.length;
    const { mean, std } = this.params.scaler;
    const scaled = (bpmMean - mean) / std;

    // Nearest cluster in scaled space
    const centers = this.params.kmeans.centers;
    let clusterLabel = 0, minDist = Infinity;
    for (let i = 0; i < centers.length; i++) {
      const d = Math.abs(scaled - centers[i][0]);
      if (d < minDist) { minDist = d; clusterLabel = i; }
    }

    const stressIndex = this.params.kmeans.cluster_order_asc.indexOf(clusterLabel);
    const nClusters = this.params.kmeans.n_clusters;
    const ratio = stressIndex / Math.max(nClusters - 1, 1);
    const { moderate, high } = this.params.stress_thresholds;

    const stressLevel = STRESS_LEVELS[Math.min(stressIndex, 2)];

    // Mirrors backend _cluster_to_stress
    let confidence: number;
    if (ratio < moderate) {
      confidence = Math.round((1.0 - ratio) * 100) / 100;
    } else if (ratio < high) {
      confidence = Math.round((0.5 + (ratio - moderate) * 0.5) * 100) / 100;
    } else {
      confidence = Math.round(ratio * 100) / 100;
    }

    // Mirrors backend _determine_traffic_light
    let trafficLight: AnalysisResult['traffic_light'];
    let verdict: AnalysisResult['verdict'];
    if (stressLevel === 'High')     { trafficLight = 'Red';    verdict = 'Unfit'; }
    else if (stressLevel === 'Moderate') { trafficLight = 'Yellow'; verdict = 'Fit'; }
    else                            { trafficLight = 'Green';  verdict = 'Fit'; }

    const [base, top] = RISK_BANDS[stressLevel];
    const riskScore = Math.round((base + confidence * (top - base)) * 10) / 10;

    return {
      traffic_light: trafficLight,
      stress_level: stressLevel,
      verdict,
      confidence_score: confidence,
      risk_score: riskScore,
      weather_impact: null,
    };
  }
}
