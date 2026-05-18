import { TrafficLight, StressLevel, Verdict, WeatherImpact } from '../analysis/analysis.types';

export interface HistoryItem {
  session_id: string;
  traffic_light: TrafficLight;
  stress_level: StressLevel;
  verdict: Verdict;
  confidence_score: number;
  weather_impact: WeatherImpact | null;
  baseline_bpm: number;
  risk_score: number;
  created_at: string;
  tags: string[];
}

export interface HistoryDetail extends HistoryItem {
  raw_data: Array<{ timestamp: string; bpm: number }> | null;
}

export interface HistorySummaryParams {
  page: number;
  limit: number;
  tags?: string[];
  date_from?: string;
  date_to?: string;
}
