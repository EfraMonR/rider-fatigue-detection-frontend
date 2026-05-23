import { TrafficLight, StressLevel, Verdict, WeatherImpact } from '../analysis/analysis.types';

export interface HistoryItem {
  id: string;
  traffic_light: TrafficLight;
  stress_level: StressLevel;
  verdict: Verdict;
  confidence_score: number; // float 0–1 from backend
  weather_impact: WeatherImpact | null;
  risk_score: number; // 0–100
  timestamp: string;
  tags: string[];
}

export interface HistoryDetail extends HistoryItem {
  created_at: string;
  raw_data: Array<{ timestamp: string; bpm: number }> | null;
}

export interface HistorySummaryParams {
  page: number;
  limit: number;
  tags?: string[];
  date_from?: string;
  date_to?: string;
}
