import { TrafficLight } from '../analysis/analysis.types';

export type TrendPeriod = 'week' | 'month';

export interface TrendPoint {
  date: string;
  session_count: number;
  avg_risk_score: number; // 0–100
  low_count: number;
  moderate_count: number;
  high_count: number;
}

export interface TrendsResponse {
  period: TrendPeriod;
  points: TrendPoint[];
}

export interface DistributionItem {
  traffic_light: TrafficLight;
  count: number;
  percentage: number;
}

export interface DistributionResponse {
  total: number;
  distribution: DistributionItem[];
  message: string;
}

export interface CorrelationPoint {
  weather_severity: string;
  session_count: number;
  avg_risk_score: number;
  green_count: number;
  yellow_count: number;
  red_count: number;
}

export interface CorrelationsResponse {
  sufficient_data: boolean;
  message?: string;
  points: CorrelationPoint[];
}
