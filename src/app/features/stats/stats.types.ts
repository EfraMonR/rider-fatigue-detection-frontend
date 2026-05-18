import { TrafficLight, StressLevel } from '../analysis/analysis.types';

export type TrendPeriod = 'week' | 'month';

export interface TrendPoint {
  date: string;
  traffic_light: TrafficLight;
  stress_level: StressLevel;
  confidence_score: number;
  risk_score: number;
}

export interface TrendsResponse {
  period: TrendPeriod;
  data: TrendPoint[];
}

export interface DistributionResponse {
  Green: number;
  Yellow: number;
  Red: number;
  total: number;
}

export interface CorrelationItem {
  factor: string;
  impact: 'low' | 'moderate' | 'high';
  description: string;
}

export type CorrelationsResponse = CorrelationItem[];
