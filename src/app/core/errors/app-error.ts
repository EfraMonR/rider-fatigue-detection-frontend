export interface AppError {
  code: string;
  message: string;
  status: number;
  details?: Record<string, unknown>;
}
