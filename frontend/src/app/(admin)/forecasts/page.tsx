'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function ForecastsPage() {
  return (
    <PlaceholderModule
      title="Demand Forecasting (ML)"
      description="Next-day and 7-day vegetable demand predictions powered by FastAPI ML microservice, historical sales, day-of-week seasonality, and weather factors."
      phase="Phase 9 (ML Demand Forecasting)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Demand Forecasts' }]}
      features={[
        'FastAPI ML microservice integration with LightGBM/XGBoost',
        'Model version metadata in every prediction response',
        'Prediction confidence intervals and feature importance charts',
        'Strict zero-data-leakage chronological evaluation',
      ]}
    />
  );
}
