export type TrafficLight = 'Green' | 'Yellow' | 'Red';
export type StressLevel  = 'Low' | 'Moderate' | 'High';
export type Verdict      = 'Fit' | 'Unfit';

export interface WeatherImpact {
  severity: 'none' | 'low' | 'moderate' | 'high';
  message: string;
}

export interface AnalysisResult {
  session_id: string;
  traffic_light: TrafficLight;
  stress_level: StressLevel;
  verdict: Verdict;
  confidence_score: number;
  weather_impact: WeatherImpact | null;
  baseline_bpm: number;
  risk_score: number;
  created_at: string;
}

export interface ManualInputSeries {
  timestamp: string;
  bpm: number;
}

export interface ManualInputRequest {
  series: ManualInputSeries[];
  lat?: number;
  lon?: number;
  tags?: string[];
}
