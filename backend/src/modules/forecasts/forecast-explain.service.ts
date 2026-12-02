import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { MLClientService } from '../../lib/ml-client/ml-client.service.js';
import { MLFeatureContribution } from '../../lib/ml-client/interfaces/ml-client.interface.js';
import { OpenAiService } from '../../lib/openai/openai.service.js';
import { PRODUCT_NAME_MAP } from './forecasts.service.js';

export interface SimpleFeatureMeta {
  simpleLabel: string;
  unit: string;
  positiveHint: string;
  negativeHint: string;
}

export const SIMPLE_FEATURE_META: Record<string, SimpleFeatureMeta> = {
  product_idx: {
    simpleLabel: 'Vegetable type baseline',
    unit: 'category index',
    positiveHint: 'This vegetable typically sells at a higher baseline volume than average.',
    negativeHint: 'This vegetable typically sells at a lower baseline volume than average.',
  },
  day_of_week: {
    simpleLabel: 'Day of the week',
    unit: 'day (0=Mon..6=Sun)',
    positiveHint: 'Shopping demand on this day of the week is historically stronger.',
    negativeHint: 'Shopping demand on this day of the week is historically quieter.',
  },
  day_of_month: {
    simpleLabel: 'Time of month',
    unit: 'day of month',
    positiveHint: 'This time of the month is associated with slightly higher sales.',
    negativeHint: 'This time of the month is associated with slightly softer sales.',
  },
  month: {
    simpleLabel: 'Month of the year',
    unit: 'month',
    positiveHint: 'Seasonal demand for this month is higher than the yearly baseline.',
    negativeHint: 'Seasonal demand for this month is lower than the yearly baseline.',
  },
  day_of_year: {
    simpleLabel: 'Seasonal period',
    unit: 'day of year',
    positiveHint: 'This seasonal period historically shows stronger demand.',
    negativeHint: 'This seasonal period historically shows lighter demand.',
  },
  is_weekend: {
    simpleLabel: 'Weekend shopping effect',
    unit: 'flag (0/1)',
    positiveHint: 'Weekend shopping patterns lift expected demand.',
    negativeHint: 'Weekday vs. weekend shopping patterns pull expected demand down.',
  },
  is_holiday: {
    simpleLabel: 'Public holiday effect',
    unit: 'flag (0/1)',
    positiveHint: 'Holiday calendar timing is associated with higher demand.',
    negativeHint: 'Holiday calendar timing is associated with lower demand.',
  },
  holiday_type: {
    simpleLabel: 'Holiday event type',
    unit: 'category',
    positiveHint: 'The holiday category for this date tends to lift demand.',
    negativeHint: 'The holiday category for this date tends to reduce demand.',
  },
  is_pre_holiday: {
    simpleLabel: 'Day before a holiday',
    unit: 'flag (0/1)',
    positiveHint: 'Pre-holiday shopping patterns point to higher demand.',
    negativeHint: 'Pre-holiday timing slightly reduces the estimate.',
  },
  is_post_holiday: {
    simpleLabel: 'Day after a holiday',
    unit: 'flag (0/1)',
    positiveHint: 'Post-holiday shopping patterns slightly lift the estimate.',
    negativeHint: 'Post-holiday timing typically sees softer demand.',
  },
  holiday_x_promo: {
    simpleLabel: 'Holiday & promotion overlap',
    unit: 'flag (0/1)',
    positiveHint: 'Combined holiday and promotion timing supports higher demand.',
    negativeHint: 'Lack of holiday-promotion overlap pulls the estimate down.',
  },
  dow_sin: {
    simpleLabel: 'Weekly sales cycle',
    unit: 'cycle value',
    positiveHint: 'The weekly sales rhythm is in a stronger phase.',
    negativeHint: 'The weekly sales rhythm is in a quieter phase.',
  },
  dow_cos: {
    simpleLabel: 'Weekly sales cycle',
    unit: 'cycle value',
    positiveHint: 'The weekly sales rhythm is in a stronger phase.',
    negativeHint: 'The weekly sales rhythm is in a quieter phase.',
  },
  month_sin: {
    simpleLabel: 'Monthly seasonal cycle',
    unit: 'cycle value',
    positiveHint: 'The monthly seasonal cycle points to higher demand.',
    negativeHint: 'The monthly seasonal cycle points to lower demand.',
  },
  month_cos: {
    simpleLabel: 'Monthly seasonal cycle',
    unit: 'cycle value',
    positiveHint: 'The monthly seasonal cycle points to higher demand.',
    negativeHint: 'The monthly seasonal cycle points to lower demand.',
  },
  doy_sin: {
    simpleLabel: 'Annual seasonal cycle',
    unit: 'cycle value',
    positiveHint: 'Annual seasonality supports higher demand.',
    negativeHint: 'Annual seasonality pulls the estimate downward.',
  },
  doy_cos: {
    simpleLabel: 'Annual seasonal cycle',
    unit: 'cycle value',
    positiveHint: 'Annual seasonality supports higher demand.',
    negativeHint: 'Annual seasonality pulls the estimate downward.',
  },
  temperature_c: {
    simpleLabel: 'Expected temperature',
    unit: '°C',
    positiveHint: 'Recorded temperature conditions are associated with higher demand.',
    negativeHint: 'Recorded temperature conditions are associated with lower demand.',
  },
  rainfall_mm: {
    simpleLabel: 'Expected rainfall',
    unit: 'mm',
    positiveHint: 'Recorded rainfall level is associated with slightly higher demand.',
    negativeHint: 'Recorded rainfall level is associated with slightly lower demand.',
  },
  humidity_percent: {
    simpleLabel: 'Humidity level',
    unit: '%',
    positiveHint: 'Humidity conditions are associated with a slight increase.',
    negativeHint: 'Humidity conditions are associated with a slight decrease.',
  },
  is_rainy: {
    simpleLabel: 'Rainy day indicator',
    unit: 'flag (0/1)',
    positiveHint: 'Rainy-day status slightly lifts the model estimate.',
    negativeHint: 'Rainy-day status pulls expected footfall and demand down.',
  },
  selling_price_per_kg: {
    simpleLabel: 'Selling price',
    unit: 'LKR/kg',
    positiveHint: 'The current selling price supports higher expected sales.',
    negativeHint: 'The current selling price pulls expected sales downward.',
  },
  wholesale_price_per_kg: {
    simpleLabel: 'Wholesale market price',
    unit: 'LKR/kg',
    positiveHint: 'The wholesale price level is associated with higher demand.',
    negativeHint: 'The wholesale price level is associated with lower demand.',
  },
  price_ratio: {
    simpleLabel: 'Retail vs. wholesale price margin',
    unit: 'ratio',
    positiveHint: 'The retail-to-wholesale price ratio supports stronger demand.',
    negativeHint: 'The retail-to-wholesale price ratio pulls demand slightly down.',
  },
  price_change_7d: {
    simpleLabel: 'Recent 7-day price change',
    unit: '%',
    positiveHint: 'Recent price movement over the past week supports higher expected demand.',
    negativeHint: 'Recent price movement over the past week pulls expected demand down.',
  },
  promotion_active: {
    simpleLabel: 'Active promotion',
    unit: 'flag (0/1)',
    positiveHint: 'Promotion status is associated with higher demand.',
    negativeHint: 'No active promotion is pulling the estimate down.',
  },
  lag_1: {
    simpleLabel: "Yesterday's sales",
    unit: 'kg',
    positiveHint: 'Strong sales yesterday support a higher day-ahead estimate.',
    negativeHint: 'Softer sales yesterday pulled the estimate downward.',
  },
  lag_2: {
    simpleLabel: 'Sales 2 days ago',
    unit: 'kg',
    positiveHint: 'Higher sales two days ago support this forecast.',
    negativeHint: 'Lower sales two days ago pulled the estimate downward.',
  },
  lag_3: {
    simpleLabel: 'Sales 3 days ago',
    unit: 'kg',
    positiveHint: 'Higher sales three days ago support this forecast.',
    negativeHint: 'Lower sales three days ago pulled the estimate downward.',
  },
  lag_7: {
    simpleLabel: 'Sales same day last week',
    unit: 'kg',
    positiveHint: 'Strong sales on this same day last week lifted the estimate.',
    negativeHint: 'Lower sales on this same day last week pulled the estimate down.',
  },
  lag_14: {
    simpleLabel: 'Sales two weeks ago',
    unit: 'kg',
    positiveHint: 'Higher sales two weeks ago lifted the estimate.',
    negativeHint: 'This historical sales value pulled the estimate downward.',
  },
  lag_28: {
    simpleLabel: 'Sales four weeks ago',
    unit: 'kg',
    positiveHint: 'Higher sales four weeks ago lifted the estimate.',
    negativeHint: 'Lower sales four weeks ago pulled the estimate downward.',
  },
  rolling_mean_7: {
    simpleLabel: 'Recent 7-day average sales',
    unit: 'kg/day',
    positiveHint: 'Recent 7-day sales activity supports a higher demand estimate.',
    negativeHint: 'Recent 7-day sales activity pulled the demand estimate down.',
  },
  rolling_std_7: {
    simpleLabel: '7-day sales variation',
    unit: 'kg',
    positiveHint: 'Recent day-to-day sales variation pushed the estimate higher.',
    negativeHint: 'Recent day-to-day sales variation pushed the estimate lower.',
  },
  rolling_mean_14: {
    simpleLabel: 'Recent 14-day sales',
    unit: 'kg/day',
    positiveHint: 'Recent sales activity supports a higher demand estimate.',
    negativeHint: 'Recent 14-day sales activity pulled the estimate downward.',
  },
  rolling_mean_28: {
    simpleLabel: 'Recent 28-day sales',
    unit: 'kg/day',
    positiveHint: 'The 4-week sales trend supports a higher demand estimate.',
    negativeHint: 'The 4-week sales trend pulled the estimate downward.',
  },
  ewm_mean_7: {
    simpleLabel: 'Weighted recent sales trend',
    unit: 'kg/day',
    positiveHint: 'The weighted recent sales trend lifted the estimate.',
    negativeHint: 'The weighted recent sales trend pulled the estimate slightly down.',
  },
};

export interface ExplainedFactorItem {
  feature: string;
  label: string;
  simpleLabel: string;
  value: number;
  unit: string;
  contributionKg: number;
  direction: 'positive' | 'negative' | 'neutral';
  plainDescription: string;
}

export interface ForecastAiExplanationBlock {
  summary: string;
  whyWeExpectThis: string;
  historicalPatternNote: string;
  practicalInterpretation: string;
  limitations: string[];
  source: 'openai' | 'deterministic-fallback';
  model: string;
  fallbackUsed: boolean;
  errorReason?: string;
}

export interface RunProductExplainResponse {
  runId: string;
  productId: string;
  productName: string;
  sku: string;
  mappedCode: string | null;
  targetDate: string;
  forecastedQtyKg: number;
  lowerBoundKg: number | null;
  upperBoundKg: number | null;
  modelVersion: string;
  explanationModelVersion: string;
  baseValueKg: number | null;
  method: string;
  nonCausalNotice: string;
  attributionNote: string;
  shapAvailable: boolean;
  currentStockKg: number | null;
  positiveFactors: ExplainedFactorItem[];
  negativeFactors: ExplainedFactorItem[];
  topFeatures: ExplainedFactorItem[];
  aiExplanation: ForecastAiExplanationBlock;
}

interface ParsedAiJson {
  summary: string;
  whyWeExpectThis: string;
  positiveInsights?: Array<{ feature: string; description: string }>;
  negativeInsights?: Array<{ feature: string; description: string }>;
  historicalPatternNote: string;
  practicalInterpretation: string;
  limitations: string[];
}

const SYSTEM_PROMPT = `You are a helpful retail demand analyst explaining a vegetable sales forecast to a shop administrator in plain, everyday English.
Strict Rules:
1. Only use facts explicitly provided inside <verified_data>. NEVER invent, modify, or recalculate forecastedQtyKg, baseValueKg, contributionKg, stock numbers, weather, promotions, or customer behavior.
2. Do NOT claim correlation proves causation. Use cautious phrasing like "is associated with", "points to", or "reflects past sales patterns".
3. Do NOT recommend exact purchase quantities unless a verified replenishment figure is present, and do NOT claim stock is insufficient unless verified currentStockKg is provided and lower than forecastedQtyKg.
4. Keep language simple and free of machine-learning jargon (avoid "log1p", "TreeSHAP", "ewm", "lag_14" in the plain-English summary).
5. Return ONLY valid JSON matching the requested schema.`;

const ATTRIBUTION_NOTE =
  'TreeSHAP contributions are exact and additive in log1p space, then proportionally mapped to kg differences from baseline. Because expm1 is nonlinear, displayed kg contributions are proportional estimates rather than exact additive Shapley values in kg space.';

const DEFAULT_NON_CAUSAL_NOTICE =
  'Feature contributions reflect statistical model associations, not proof of real-world causation.';

@Injectable()
export class ForecastExplainService {
  private readonly logger = new Logger(ForecastExplainService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mlClientService: MLClientService,
    private readonly openAiService: OpenAiService,
  ) {}

  async explainRunProduct(
    runId: string,
    productId: string,
  ): Promise<RunProductExplainResponse> {
    const run = await this.prisma.forecastRun.findUnique({
      where: { id: runId },
    });
    if (!run) {
      throw new NotFoundException(`Forecast run "${runId}" not found`);
    }

    const result = await this.prisma.forecastResult.findFirst({
      where: { forecastRunId: runId, productId },
      include: {
        product: { include: { category: true } },
      },
    });
    if (!result) {
      throw new NotFoundException(
        `Forecast result for product "${productId}" in run "${runId}" not found`,
      );
    }

    const stockAgg = await this.prisma.inventoryBatch.aggregate({
      where: {
        productId,
        remainingQtyKg: { gt: 0 },
        expiryDate: { gt: new Date() },
      },
      _sum: { remainingQtyKg: true },
    });
    const currentStockKg =
      stockAgg._sum.remainingQtyKg !== null && stockAgg._sum.remainingQtyKg !== undefined
        ? Number(stockAgg._sum.remainingQtyKg)
        : null;

    const targetDateStr = result.targetDate.toISOString().slice(0, 10);
    const forecastedQtyKg = Number(result.forecastedQtyKg);
    const lowerBoundKg = result.lowerBoundKg !== null ? Number(result.lowerBoundKg) : null;
    const upperBoundKg = result.upperBoundKg !== null ? Number(result.upperBoundKg) : null;
    const mappedCode = this.mapProductName(result.product.name);

    let shapAvailable = false;
    let baseValueKg: number | null = null;
    let method = 'ML TreeSHAP Unavailable (Persisted Forecast Preserved)';
    let nonCausalNotice = DEFAULT_NON_CAUSAL_NOTICE;
    let explanationModelVersion = run.modelVersion;
    let enrichedFeatures: ExplainedFactorItem[] = [];

    if (!mappedCode) {
      method = 'Not Mapped to Canonical ML Dataset';
      nonCausalNotice =
        'This product is outside the 15 canonical ML dataset vegetables and has no TreeSHAP feature breakdown.';
    } else {
      const mlExplain = await this.mlClientService.explainPrediction({
        productId: mappedCode,
        targetDate: targetDateStr,
        sellingPrice: Number(result.product.sellingPrice),
      });

      if (mlExplain.modelVersion !== 'fallback-heuristic') {
        shapAvailable = true;
        baseValueKg = mlExplain.baseValueKg;
        method = mlExplain.method;
        nonCausalNotice = mlExplain.nonCausalNotice || DEFAULT_NON_CAUSAL_NOTICE;
        explanationModelVersion = mlExplain.modelVersion;
        enrichedFeatures = mlExplain.topFeatures.map((f) => this.enrichFeature(f));
      }
    }

    const positiveFactors = enrichedFeatures.filter((f) => f.direction === 'positive');
    const negativeFactors = enrichedFeatures.filter((f) => f.direction === 'negative');

    const aiResult = await this.generateAiNarrative({
      productName: result.product.name,
      targetDate: targetDateStr,
      forecastedQtyKg,
      lowerBoundKg,
      upperBoundKg,
      baseValueKg,
      modelVersion: run.modelVersion,
      method,
      shapAvailable,
      currentStockKg,
      positiveFactors,
      negativeFactors,
    });

    const insightMap = new Map<string, string>();
    for (const item of aiResult.positiveInsights || []) {
      insightMap.set(item.feature, item.description);
    }
    for (const item of aiResult.negativeInsights || []) {
      insightMap.set(item.feature, item.description);
    }

    const applyInsights = (items: ExplainedFactorItem[]) =>
      items.map((item) => ({
        ...item,
        plainDescription: insightMap.get(item.feature) || item.plainDescription,
      }));

    return {
      runId: run.id,
      productId: result.product.id,
      productName: result.product.name,
      sku: result.product.sku,
      mappedCode,
      targetDate: targetDateStr,
      forecastedQtyKg,
      lowerBoundKg,
      upperBoundKg,
      modelVersion: run.modelVersion,
      explanationModelVersion,
      baseValueKg,
      method,
      nonCausalNotice,
      attributionNote: ATTRIBUTION_NOTE,
      shapAvailable,
      currentStockKg,
      positiveFactors: applyInsights(positiveFactors),
      negativeFactors: applyInsights(negativeFactors),
      topFeatures: applyInsights(enrichedFeatures),
      aiExplanation: aiResult.aiExplanation,
    };
  }

  private mapProductName(name: string): string | null {
    const lower = name.toLowerCase();
    for (const [key, val] of Object.entries(PRODUCT_NAME_MAP)) {
      if (lower.includes(key)) {
        return val;
      }
    }
    return null;
  }

  private enrichFeature(f: MLFeatureContribution): ExplainedFactorItem {
    const meta = SIMPLE_FEATURE_META[f.feature];
    const simpleLabel = meta?.simpleLabel || f.label;
    const unit = meta?.unit || 'value';
    const plainDescription =
      f.direction === 'positive'
        ? meta?.positiveHint || `${simpleLabel} lifted the forecast estimate.`
        : f.direction === 'negative'
        ? meta?.negativeHint || `${simpleLabel} pulled the forecast estimate downward.`
        : `${simpleLabel} had a minimal effect on this forecast.`;

    return {
      feature: f.feature,
      label: f.label,
      simpleLabel,
      value: f.value,
      unit,
      contributionKg: f.contributionKg,
      direction: f.direction,
      plainDescription,
    };
  }

  private async generateAiNarrative(input: {
    productName: string;
    targetDate: string;
    forecastedQtyKg: number;
    lowerBoundKg: number | null;
    upperBoundKg: number | null;
    baseValueKg: number | null;
    modelVersion: string;
    method: string;
    shapAvailable: boolean;
    currentStockKg: number | null;
    positiveFactors: ExplainedFactorItem[];
    negativeFactors: ExplainedFactorItem[];
  }): Promise<{
    aiExplanation: ForecastAiExplanationBlock;
    positiveInsights?: Array<{ feature: string; description: string }>;
    negativeInsights?: Array<{ feature: string; description: string }>;
  }> {
    if (!this.openAiService.isConfigured()) {
      return {
        aiExplanation: this.buildDeterministicFallback(
          input,
          'OpenAI API key is not configured.',
        ),
      };
    }

    const verifiedPayload = {
      productName: input.productName,
      forecastDate: input.targetDate,
      predictedQtyKg: Number(input.forecastedQtyKg.toFixed(2)),
      lowerBoundKg: input.lowerBoundKg !== null ? Number(input.lowerBoundKg.toFixed(2)) : null,
      upperBoundKg: input.upperBoundKg !== null ? Number(input.upperBoundKg.toFixed(2)) : null,
      baselineKg: input.baseValueKg !== null ? Number(input.baseValueKg.toFixed(2)) : null,
      modelVersion: input.modelVersion,
      explanationMethod: input.method,
      shapAvailable: input.shapAvailable,
      verifiedCurrentStockKg:
        input.currentStockKg !== null ? Number(input.currentStockKg.toFixed(2)) : null,
      topPositiveFactors: input.positiveFactors.slice(0, 5).map((f) => ({
        feature: f.feature,
        simpleLabel: f.simpleLabel,
        value: f.value,
        unit: f.unit,
        contributionKg: f.contributionKg,
      })),
      topNegativeFactors: input.negativeFactors.slice(0, 5).map((f) => ({
        feature: f.feature,
        simpleLabel: f.simpleLabel,
        value: f.value,
        unit: f.unit,
        contributionKg: f.contributionKg,
      })),
    };

    const userPrompt = [
      'Explain the following verified vegetable demand forecast concisely for a shop administrator.',
      'Keep every field very short and easy to scan (1 short sentence per field, no filler).',
      'Return a JSON object with keys:',
      '- "summary": 1 short sentence stating the expected kg and date.',
      '- "whyWeExpectThis": 1-2 short sentences explaining the main drivers in plain English.',
      '- "positiveInsights": array of {"feature": "<exact feature key>", "description": "<max 10 words>"} for topPositiveFactors.',
      '- "negativeInsights": array of {"feature": "<exact feature key>", "description": "<max 10 words>"} for topNegativeFactors.',
      '- "historicalPatternNote": 1 short sentence on historical sales pattern.',
      '- "practicalInterpretation": 1 short cautious sentence on checking stock before replenishing.',
      '- "limitations": array of 1 short limitation sentence.',
      '',
      '<verified_data>',
      JSON.stringify(verifiedPayload),
      '</verified_data>',
    ].join('\n');

    const completion = await this.openAiService.createChatCompletion(
      [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      { responseFormatJson: true, maxTokens: 700 },
    );

    if (!completion.success) {
      return {
        aiExplanation: this.buildDeterministicFallback(
          input,
          completion.errorReason || 'OpenAI provider unavailable.',
        ),
      };
    }

    const parsed = this.parseAndValidateAiJson(
      completion.content,
      verifiedPayload,
      input,
    );

    if (!parsed) {
      this.logger.warn('Rejected invalid or ungrounded OpenAI forecast explanation; using deterministic fallback.');
      return {
        aiExplanation: this.buildDeterministicFallback(
          input,
          'AI response failed schema or number-grounding validation.',
        ),
      };
    }

    return {
      aiExplanation: {
        summary: parsed.summary,
        whyWeExpectThis: parsed.whyWeExpectThis,
        historicalPatternNote: parsed.historicalPatternNote,
        practicalInterpretation: parsed.practicalInterpretation,
        limitations: parsed.limitations,
        source: 'openai',
        model: completion.model,
        fallbackUsed: false,
      },
      positiveInsights: parsed.positiveInsights,
      negativeInsights: parsed.negativeInsights,
    };
  }

  private parseAndValidateAiJson(
    raw: string,
    verifiedPayload: Record<string, unknown>,
    input: {
      positiveFactors: ExplainedFactorItem[];
      negativeFactors: ExplainedFactorItem[];
      targetDate: string;
    },
  ): ParsedAiJson | null {
    let obj: unknown;
    try {
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      obj = JSON.parse(cleaned);
    } catch {
      return null;
    }

    if (!obj || typeof obj !== 'object') {
      return null;
    }

    const record = obj as Record<string, unknown>;
    const requiredStrings = [
      'summary',
      'whyWeExpectThis',
      'historicalPatternNote',
      'practicalInterpretation',
    ];
    for (const key of requiredStrings) {
      if (typeof record[key] !== 'string' || !(record[key] as string).trim()) {
        return null;
      }
    }

    if (
      !Array.isArray(record.limitations) ||
      record.limitations.length === 0 ||
      record.limitations.some((l) => typeof l !== 'string' || !l.trim())
    ) {
      return null;
    }

    const allowedPos = new Set(input.positiveFactors.map((f) => f.feature));
    const allowedNeg = new Set(input.negativeFactors.map((f) => f.feature));

    const validateInsights = (
      arr: unknown,
      allowed: Set<string>,
    ): Array<{ feature: string; description: string }> | null => {
      if (arr === undefined) return [];
      if (!Array.isArray(arr)) return null;
      const out: Array<{ feature: string; description: string }> = [];
      for (const item of arr) {
        if (!item || typeof item !== 'object') return null;
        const r = item as Record<string, unknown>;
        if (
          typeof r.feature !== 'string' ||
          typeof r.description !== 'string' ||
          !r.description.trim() ||
          !allowed.has(r.feature)
        ) {
          return null;
        }
        out.push({ feature: r.feature, description: r.description.trim() });
      }
      return out;
    };

    const positiveInsights = validateInsights(record.positiveInsights, allowedPos);
    const negativeInsights = validateInsights(record.negativeInsights, allowedNeg);
    if (!positiveInsights || !negativeInsights) {
      return null;
    }

    const allNarrativeText = [
      record.summary,
      record.whyWeExpectThis,
      record.historicalPatternNote,
      record.practicalInterpretation,
      ...(record.limitations as string[]),
      ...positiveInsights.map((i) => i.description),
      ...negativeInsights.map((i) => i.description),
    ].join(' ');

    if (!this.areNumbersGrounded(allNarrativeText, verifiedPayload, input.targetDate)) {
      return null;
    }

    return {
      summary: (record.summary as string).trim(),
      whyWeExpectThis: (record.whyWeExpectThis as string).trim(),
      positiveInsights,
      negativeInsights,
      historicalPatternNote: (record.historicalPatternNote as string).trim(),
      practicalInterpretation: (record.practicalInterpretation as string).trim(),
      limitations: (record.limitations as string[]).map((s) => s.trim()),
    };
  }

  private areNumbersGrounded(
    text: string,
    verifiedPayload: Record<string, unknown>,
    targetDate: string,
  ): boolean {
    const allowed = new Set<string>(['1', '2', '3', '4', '7', '14', '28']);
    const [year, month, day] = targetDate.split('-');
    if (year) allowed.add(String(Number(year)));
    if (month) allowed.add(String(Number(month)));
    if (day) allowed.add(String(Number(day)));

    const collectNumbers = (val: unknown) => {
      if (typeof val === 'number' && Number.isFinite(val)) {
        const abs = Math.abs(val);
        allowed.add(String(abs));
        allowed.add(abs.toFixed(1));
        allowed.add(abs.toFixed(2));
        allowed.add(abs.toFixed(3));
        allowed.add(String(Math.round(abs)));
      } else if (Array.isArray(val)) {
        val.forEach(collectNumbers);
      } else if (val && typeof val === 'object') {
        Object.values(val).forEach(collectNumbers);
      }
    };
    collectNumbers(verifiedPayload);

    const matches = text.match(/\b\d+(?:\.\d+)?\b/g) || [];
    for (const numStr of matches) {
      const normalized = numStr.includes('.')
        ? numStr
        : String(Number(numStr));
      if (!allowed.has(numStr) && !allowed.has(normalized)) {
        return false;
      }
    }
    return true;
  }

  private buildDeterministicFallback(
    input: {
      productName: string;
      targetDate: string;
      forecastedQtyKg: number;
      baseValueKg: number | null;
      shapAvailable: boolean;
      currentStockKg: number | null;
      positiveFactors: ExplainedFactorItem[];
      negativeFactors: ExplainedFactorItem[];
    },
    errorReason: string,
  ): ForecastAiExplanationBlock {
    const qtyStr = input.forecastedQtyKg.toFixed(2);
    const summary = `${input.productName} is expected to sell approximately ${qtyStr} kg on ${input.targetDate}.`;

    const topPos = input.positiveFactors[0];
    const topNeg = input.negativeFactors[0];

    let whyWeExpectThis: string;
    if (!input.shapAvailable) {
      whyWeExpectThis =
        'Detailed feature contributions from the ML explainability service are currently unavailable, so only the saved forecast quantity is shown.';
    } else if (topPos && topNeg) {
      whyWeExpectThis = `${topPos.simpleLabel} had the largest upward influence (+${topPos.contributionKg.toFixed(2)} kg), while ${topNeg.simpleLabel} pulled the estimate down (${topNeg.contributionKg.toFixed(2)} kg).`;
    } else if (topPos) {
      whyWeExpectThis = `${topPos.simpleLabel} had the largest upward influence (+${topPos.contributionKg.toFixed(2)} kg) on this forecast.`;
    } else if (topNeg) {
      whyWeExpectThis = `${topNeg.simpleLabel} had the largest downward influence (${topNeg.contributionKg.toFixed(2)} kg) on this forecast.`;
    } else {
      whyWeExpectThis = 'The prediction stayed close to the model baseline with no large positive or negative shifts.';
    }

    const historicalFactors = [...input.positiveFactors, ...input.negativeFactors].filter((f) =>
      f.feature.startsWith('lag_') || f.feature.startsWith('rolling_') || f.feature.startsWith('ewm_'),
    );
    const historicalPatternNote =
      historicalFactors.length > 0
        ? `Key historical sales signals include ${historicalFactors
            .slice(0, 2)
            .map((f) => `${f.simpleLabel.toLowerCase()} (${f.value.toFixed(2)} ${f.unit})`)
            .join(' and ')}.`
        : 'Historical sales breakdown is not available for this explanation.';

    const practicalInterpretation =
      input.currentStockKg !== null
        ? `Use this ${qtyStr} kg forecast as a planning estimate alongside your verified available stock (${input.currentStockKg.toFixed(2)} kg) before deciding on replenishment.`
        : 'Use this forecast as a planning estimate and check available store stock before replenishing.';

    return {
      summary,
      whyWeExpectThis,
      historicalPatternNote,
      practicalInterpretation,
      limitations: [
        'Feature contributions reflect statistical associations in historical data, not proof of real-world causation.',
        'Sudden local events, walk-in bulk orders, or unexpected market changes are not directly known by the model.',
      ],
      source: 'deterministic-fallback',
      model: 'deterministic-fallback',
      fallbackUsed: true,
      errorReason,
    };
  }
}
