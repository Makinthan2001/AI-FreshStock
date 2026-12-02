import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface OpenAiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OpenAiCompletionResult {
  success: boolean;
  content: string;
  model: string;
  providerAvailable: boolean;
  errorReason?: string;
}

export interface OpenAiCompletionOptions {
  responseFormatJson?: boolean;
  maxTokens?: number;
  temperature?: number;
}

@Injectable()
export class OpenAiService {
  private readonly logger = new Logger(OpenAiService.name);
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs = 12000;
  private readonly endpoint = 'https://api.openai.com/v1/chat/completions';

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('OPENAI_API_KEY', '')?.trim() || '';
    this.model = this.configService.get<string>('OPENAI_MODEL', 'gpt-4o-mini') || 'gpt-4o-mini';
  }

  isConfigured(): boolean {
    return (
      Boolean(this.apiKey) &&
      !this.apiKey.startsWith('sk-optional') &&
      !this.apiKey.startsWith('CHANGE_ME')
    );
  }

  getModelName(): string {
    return this.model;
  }

  /**
   * Calls OpenAI Chat Completions API in strictly read-only text mode (no tools, no function calls).
   * Returns a structured result with graceful fallback metadata on timeout or provider error.
   */
  async createChatCompletion(
    messages: OpenAiChatMessage[],
    options?: OpenAiCompletionOptions,
  ): Promise<OpenAiCompletionResult> {
    if (!this.isConfigured()) {
      return {
        success: false,
        content: '',
        model: 'deterministic-fallback',
        providerAvailable: false,
        errorReason: 'OPENAI_API_KEY is not configured for live LLM phrasing.',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: options?.temperature ?? 0.2,
          max_tokens: options?.maxTokens ?? 600,
          ...(options?.responseFormatJson
            ? { response_format: { type: 'json_object' } }
            : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        // Log HTTP status only; never log headers or API key
        this.logger.warn(`OpenAI API returned HTTP ${response.status}`);
        return {
          success: false,
          content: '',
          model: this.model,
          providerAvailable: false,
          errorReason: `OpenAI provider returned HTTP ${response.status}`,
        };
      }

      const data = (await response.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
      };

      const content = data?.choices?.[0]?.message?.content?.trim() || '';
      if (!content) {
        return {
          success: false,
          content: '',
          model: data?.model || this.model,
          providerAvailable: false,
          errorReason: 'OpenAI returned an empty response.',
        };
      }

      return {
        success: true,
        content,
        model: data?.model || this.model,
        providerAvailable: true,
      };
    } catch (err: any) {
      const reason =
        err?.name === 'AbortError'
          ? 'OpenAI request timed out'
          : err?.message || 'Network error reaching OpenAI';
      this.logger.warn(`OpenAI completion failed: ${reason}`);
      return {
        success: false,
        content: '',
        model: this.model,
        providerAvailable: false,
        errorReason: reason,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
