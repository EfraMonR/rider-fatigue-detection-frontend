export type TrafficLight = 'Green' | 'Yellow' | 'Red';
export type StressLevel  = 'Low' | 'Moderate' | 'High';
export type Verdict      = 'Fit' | 'Unfit';

export interface WeatherImpact {
  severity: 'none' | 'low' | 'moderate' | 'high';
  message: string;
}

export interface AnalysisResult {
  session_id?: string;
  traffic_light: TrafficLight;
  stress_level: StressLevel;
  verdict: Verdict;
  confidence_score: number; // integer 0–100 from backend
  weather_impact: WeatherImpact | null;
  risk_score: number; // 0–100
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
