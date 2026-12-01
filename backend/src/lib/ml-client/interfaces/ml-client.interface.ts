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

export interface MLFeatureContribution {
  feature: string;
  label: string;
  value: number;
  contributionKg: number;
  direction: 'positive' | 'negative' | 'neutral';
}

export interface MLExplainResponse {
  productId: string;
  targetDate: string;
  forecastedQtyKg: number;
  baseValueKg: number;
  modelVersion: string;
  method: string;
  nonCausalNotice: string;
  topFeatures: MLFeatureContribution[];
}

export interface MLGlobalFeatureImportanceItem {
  feature: string;
  label: string;
  importance: number;
  sharePct: number;
}

export interface MLGlobalExplainResponse {
  modelVersion: string;
  method: string;
  nonCausalNotice: string;
  features: MLGlobalFeatureImportanceItem[];
}
