import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  MLBatchPredictResponse,
  MLEvaluationResponse,
  MLExplainResponse,
  MLGlobalExplainResponse,
  MLPredictRequest,
  MLPredictResponse,
} from './interfaces/ml-client.interface.js';

@Injectable()
export class MLClientService {
  private readonly logger = new Logger(MLClientService.name);
  private readonly mlServiceUrl: string;
  private readonly mlServiceKey: string;
  private readonly timeoutMs: number;

  constructor(private readonly configService: ConfigService) {
    this.mlServiceUrl = this.configService.get<string>('ML_SERVICE_URL', 'http://localhost:8000');
    this.mlServiceKey = this.configService.get<string>('ML_SERVICE_KEY', 'CHANGE_ME_INTERNAL_ML_SECRET_KEY');
    const configuredTimeout = Number(this.configService.get<number>('ML_SERVICE_TIMEOUT_MS', 15000));
    this.timeoutMs = Number.isFinite(configuredTimeout) && configuredTimeout >= 1000 ? configuredTimeout : 15000;
  }

  private mapFetchError(err: any, operation: string): never {
    if (err instanceof GatewayTimeoutException || err instanceof ServiceUnavailableException || err instanceof BadGatewayException) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      this.logger.error(`ML service ${operation} timed out after ${this.timeoutMs} ms`);
      throw new GatewayTimeoutException(
        `ML ${operation} timed out after ${this.timeoutMs} ms. Please try again.`,
      );
    }
    this.logger.error(`ML service ${operation} unavailable: ${err?.message || 'connection error'}`);
    throw new ServiceUnavailableException(
      `ML service is currently unavailable for ${operation}. Ensure ml-service is running on ${this.mlServiceUrl}.`,
    );
  }

  private validatePredictItem(item: unknown, index: number): MLPredictResponse {
    const obj = item as Partial<MLPredictResponse> | null;
    if (
      !obj ||
      typeof obj.forecastedQtyKg !== 'number' ||
      !Number.isFinite(obj.forecastedQtyKg) ||
      obj.forecastedQtyKg < 0 ||
      typeof obj.lowerBoundKg !== 'number' ||
      !Number.isFinite(obj.lowerBoundKg) ||
      obj.lowerBoundKg < 0 ||
      typeof obj.upperBoundKg !== 'number' ||
      !Number.isFinite(obj.upperBoundKg) ||
      typeof obj.modelVersion !== 'string' ||
      !obj.modelVersion ||
      obj.modelVersion === 'fallback-heuristic'
    ) {
      throw new BadGatewayException(
        `ML service returned an invalid prediction item at index ${index}.`,
      );
    }
    return obj as MLPredictResponse;
  }

  /**
   * Generates a day-ahead forecast for a single product.
   * Explicitly fails on timeout, unavailability, or invalid payload (no silent fake predictions).
   */
  async predictSingle(request: MLPredictRequest): Promise<MLPredictResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const startedAt = Date.now();

    try {
      const res = await fetch(`${this.mlServiceUrl}/v1/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Key': this.mlServiceKey,
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      if (!res.ok) {
        const msg = `ML Service /v1/predict responded with HTTP ${res.status}`;
        this.logger.error(msg);
        throw res.status >= 500
          ? new BadGatewayException(msg)
          : new ServiceUnavailableException(msg);
      }

      const data = this.validatePredictItem(await res.json(), 0);
      this.logger.log(
        `ML predictSingle completed in ${Date.now() - startedAt} ms (modelVersion=${data.modelVersion}, productId=${data.productId})`,
      );
      return data;
    } catch (err: any) {
      this.mapFetchError(err, 'single prediction');
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Generates batch day-ahead forecasts for multiple produce items.
   * Explicitly fails on timeout, unavailability, or invalid payload (no silent 15 kg heuristic fallback).
   */
  async predictBatch(requests: MLPredictRequest[]): Promise<MLBatchPredictResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const startedAt = Date.now();

    try {
      const res = await fetch(`${this.mlServiceUrl}/v1/predict/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Key': this.mlServiceKey,
        },
        body: JSON.stringify({ items: requests }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const msg = `ML Service /v1/predict/batch responded with HTTP ${res.status}`;
        this.logger.error(msg);
        throw res.status >= 500
          ? new BadGatewayException(msg)
          : new ServiceUnavailableException(msg);
      }

      const data = (await res.json()) as Partial<MLBatchPredictResponse> | null;
      if (
        !data ||
        !Array.isArray(data.items) ||
        data.items.length !== requests.length ||
        typeof data.modelVersion !== 'string' ||
        !data.modelVersion ||
        data.modelVersion === 'fallback-heuristic'
      ) {
        throw new BadGatewayException(
          `ML service returned an invalid batch prediction response (expected ${requests.length} items).`,
        );
      }

      const validatedItems = data.items.map((item, idx) => this.validatePredictItem(item, idx));
      const durationMs = Date.now() - startedAt;
      this.logger.log(
        `ML predictBatch completed in ${durationMs} ms (modelVersion=${data.modelVersion}, count=${validatedItems.length})`,
      );

      return {
        items: validatedItems,
        modelVersion: data.modelVersion,
        count: validatedItems.length,
      };
    } catch (err: any) {
      this.mapFetchError(err, 'batch prediction');
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Retrieves verified model evaluation metrics and baseline comparisons.
   */
  async getEvaluation(): Promise<MLEvaluationResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.mlServiceUrl}/v1/evaluation`, {
        method: 'GET',
        headers: {
          'X-Internal-Key': this.mlServiceKey,
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`ML Service responded with HTTP ${res.status}`);
      }

      return (await res.json()) as MLEvaluationResponse;
    } catch (err: any) {
      this.logger.warn(`Could not reach ML service evaluation endpoint: ${err?.message}`);
      throw new ServiceUnavailableException(
        'ML evaluation service is currently unavailable. Ensure the ML service is running on port 8000.',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Explains a single day-ahead demand prediction using LightGBM TreeSHAP.
   * Falls back gracefully if ML service is offline.
   */
  async explainPrediction(request: MLPredictRequest): Promise<MLExplainResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.mlServiceUrl}/v1/explain`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Key': this.mlServiceKey,
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`ML Service responded with HTTP ${res.status}`);
      }

      return (await res.json()) as MLExplainResponse;
    } catch (err: any) {
      this.logger.warn(`ML explainability call failed (${err?.message}). Using fallback.`);
      return {
        productId: request.productId,
        targetDate: request.targetDate,
        forecastedQtyKg: 15.0,
        baseValueKg: 15.0,
        modelVersion: 'fallback-heuristic',
        method: 'Heuristic Fallback (ML Service Unavailable)',
        nonCausalNotice:
          'Feature contributions are statistical model explanations, not proof of real-world causation.',
        topFeatures: [
          {
            feature: 'rolling_mean_7',
            label: '7-Day Average Sales',
            value: 15.0,
            contributionKg: 0,
            direction: 'neutral',
          },
        ],
      };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Retrieves global feature importance rankings from the ML service.
   */
  async getGlobalExplainability(): Promise<MLGlobalExplainResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.mlServiceUrl}/v1/explain/global`, {
        method: 'GET',
        headers: {
          'X-Internal-Key': this.mlServiceKey,
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`ML Service responded with HTTP ${res.status}`);
      }

      return (await res.json()) as MLGlobalExplainResponse;
    } catch (err: any) {
      this.logger.warn(`Could not reach ML global explain endpoint: ${err?.message}`);
      return {
        modelVersion: 'fallback-heuristic',
        method: 'Fallback Feature List',
        nonCausalNotice:
          'Feature rankings are statistical model explanations, not proof of real-world causation.',
        features: [
          { feature: 'rolling_mean_7', label: '7-Day Average Sales', importance: 100, sharePct: 40 },
          { feature: 'lag_7', label: 'Sales Same Day Last Week (Lag 7)', importance: 75, sharePct: 30 },
          { feature: 'lag_1', label: "Yesterday's Sales (Lag 1)", importance: 50, sharePct: 20 },
          { feature: 'selling_price_per_kg', label: 'Selling Price (LKR/kg)', importance: 25, sharePct: 10 },
        ],
      };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Health check to test connectivity to the FastAPI microservice.
   */
  async getHealth(): Promise<{ status: string; modelVersion: string; reachable: boolean }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);

    try {
      const res = await fetch(`${this.mlServiceUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      });

      if (res.ok) {
        const data = await res.json();
        return {
          status: data.status || 'healthy',
          modelVersion: data.modelVersion || 'unknown',
          reachable: true,
        };
      }
      return { status: 'unhealthy', modelVersion: 'unknown', reachable: false };
    } catch {
      return { status: 'unreachable', modelVersion: 'none', reachable: false };
    } finally {
      clearTimeout(timer);
    }
  }
}
