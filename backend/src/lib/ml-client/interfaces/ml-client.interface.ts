export interface MLPredictRequest {
  productId: string;
  targetDate: string;
  sellingPrice?: number;
  isPromotion?: boolean;
  temperature?: number;
  rainfall?: number;
  humidity?: number;
}

export interface MLPredictResponse {
  productId: string;
  targetDate: string;
  forecastedQtyKg: number;
  lowerBoundKg: number;
  upperBoundKg: number;
  confidence: number;
  modelVersion: string;
}

export interface MLBatchPredictResponse {
  items: MLPredictResponse[];
  modelVersion: string;
  count: number;
}

export interface MLEvaluationResponse {
  modelVersion: string;
  trainDates: Record<string, any>;
  testDates: Record<string, any>;
  testMetrics: {
    mae: number;
    rmse: number;
    wape: number;
  };
  baselineComparison: {
    seasonalNaive7: { mae: number; rmse: number; wape: number };
    movingAverage7: { mae: number; rmse: number; wape: number };
  };
  featureCount: number;
  features: string[];
}
