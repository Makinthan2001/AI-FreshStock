'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function AiAssistantPage() {
  return (
    <PlaceholderModule
      title="OpenAI Retail Explanation Assistant"
      description="Natural language queries into stock health, forecast anomalies, and replenishment rationales. AI calls are mediated strictly through NestJS with zero direct database mutation authority."
      phase="Phase 11 (Explainability & AI Assistant)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'AI Assistant' }]}
      features={[
        'Interactive store assistant powered by OpenAI API',
        'Strict read-only context injection (AI cannot alter inventory or financial data)',
        'Explanation of ML model predictions and factor influences',
        'Natural-language inventory status and supplier performance queries',
      ]}
    />
  );
}
