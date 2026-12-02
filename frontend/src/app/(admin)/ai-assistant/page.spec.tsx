import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AiAssistantPage from './page';
import * as assistantApi from '@/lib/api/assistant';

vi.mock('@/lib/api/assistant', () => ({
  getAssistantStatus: vi.fn(),
  askAssistant: vi.fn(),
}));

describe('AiAssistantPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(assistantApi.getAssistantStatus).mockResolvedValue({
      configured: true,
      model: 'gpt-4o-mini',
      readOnly: true,
      limitationNotice: 'Read-only notice.',
    });
  });

  it('renders minimal welcome screen, READ-ONLY badge, and 5 quick questions', async () => {
    render(<AiAssistantPage />);

    expect(screen.getByText('AI Assistant')).toBeInTheDocument();
    expect(screen.getByText('READ-ONLY')).toBeInTheDocument();
    expect(screen.getByText('How can I help you today?')).toBeInTheDocument();
    expect(
      screen.getByText('Ask me about your inventory, sales, forecasts, and replenishment.'),
    ).toBeInTheDocument();

    expect(screen.getByText('Which products are low in stock?')).toBeInTheDocument();
    expect(screen.getByText("What are today's top-selling vegetables?")).toBeInTheDocument();
    expect(screen.getByText('Which products are at expiry risk?')).toBeInTheDocument();
    expect(screen.getByText('What should I reorder?')).toBeInTheDocument();
    expect(screen.getByText('Summarize recent sales.')).toBeInTheDocument();
  });

  it('submits quick question, renders Markdown AI response with model & Verified status', async () => {
    vi.mocked(assistantApi.askAssistant).mockResolvedValue({
      answer: '**Reorder Summary**\n- Tomatoes: `104.54 kg`',
      model: 'gpt-4o-mini',
      usedFallback: false,
      numberValidationPassed: true,
      limitationNotice: 'Read-only',
      readOnlyNotice: 'Read-only',
      verifiedFactsSummary: {
        activeProductCount: 15,
        expiringBatchesCount: 0,
        forecastDate: '2026-12-03',
        totalForecastKg: 280,
        pendingRecommendations: 18,
        hasSimulation: false,
      },
    });

    render(<AiAssistantPage />);
    fireEvent.click(screen.getByText('What should I reorder?'));

    await waitFor(() => {
      expect(assistantApi.askAssistant).toHaveBeenCalledWith({
        question: 'What should I reorder?',
        scope: 'ALL',
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Reorder Summary')).toBeInTheDocument();
    });
    expect(screen.getByText('104.54 kg')).toBeInTheDocument();
    expect(screen.getByText('gpt-4o-mini')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.queryByText('Fallback applied')).not.toBeInTheDocument();
  });

  it('handles Enter to send, Shift+Enter without sending, and disables empty send', async () => {
    vi.mocked(assistantApi.askAssistant).mockResolvedValue({
      answer: 'Fallback response text.',
      model: 'deterministic-fallback',
      usedFallback: true,
      numberValidationPassed: false,
      limitationNotice: 'Read-only',
      readOnlyNotice: 'Read-only',
      verifiedFactsSummary: {
        activeProductCount: 15,
        expiringBatchesCount: 0,
        forecastDate: null,
        totalForecastKg: null,
        pendingRecommendations: 0,
        hasSimulation: false,
      },
    });

    render(<AiAssistantPage />);
    const textarea = screen.getByPlaceholderText('Ask anything about your business...');
    const sendBtn = screen.getByLabelText('Send message');

    expect(sendBtn).toBeDisabled();

    fireEvent.change(textarea, { target: { value: 'Summarize recent sales' } });
    expect(sendBtn).not.toBeDisabled();

    // Shift+Enter should NOT submit
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
    expect(assistantApi.askAssistant).not.toHaveBeenCalled();

    // Enter without Shift submits
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(screen.getByText('Fallback response text.')).toBeInTheDocument();
    });
    expect(screen.getByText('Fallback applied')).toBeInTheDocument();
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  });

  it('displays error banner when askAssistant fails', async () => {
    vi.mocked(assistantApi.askAssistant).mockRejectedValue(new Error('Network error'));

    render(<AiAssistantPage />);
    const textarea = screen.getByPlaceholderText('Ask anything about your business...');
    fireEvent.change(textarea, { target: { value: 'Any low stock?' } });
    fireEvent.click(screen.getByLabelText('Send message'));

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });
});
