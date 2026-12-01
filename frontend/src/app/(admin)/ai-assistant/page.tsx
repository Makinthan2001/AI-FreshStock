'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  Bot,
  Send,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  Lock,
  RefreshCw,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  askAssistant,
  AssistantAnswerResponse,
  AssistantScope,
  AssistantStatusResponse,
  getAssistantStatus,
} from '@/lib/api/assistant';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  meta?: AssistantAnswerResponse;
}

const QUICK_PROMPTS: Array<{ label: string; scope: AssistantScope; question: string }> = [
  {
    label: "Tomorrow's Sales Forecast",
    scope: 'FORECAST',
    question: "Summarize tomorrow's expected vegetable sales and highlight the highest-demand items.",
  },
  {
    label: 'Expiring Stock Watch',
    scope: 'EXPIRY',
    question: 'Which vegetable batches are expiring within the next 5 days?',
  },
  {
    label: 'Replenishment Orders',
    scope: 'REPLENISHMENT',
    question: 'Summarize our pending smart replenishment recommendations.',
  },
  {
    label: 'Simulated Profit Comparison',
    scope: 'SIMULATION',
    question: 'Compare the latest simulated purchasing strategies and wastage costs.',
  },
];

export default function AiAssistantPage() {
  const [status, setStatus] = useState<AssistantStatusResponse | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [scope, setScope] = useState<AssistantScope>('ALL');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAssistantStatus()
      .then(setStatus)
      .catch(() => {
        // Non-blocking status check
      });
  }, []);

  const handleSend = async (overrideQuestion?: string, overrideScope?: AssistantScope) => {
    const q = (overrideQuestion ?? question).trim();
    const s = overrideScope ?? scope;
    if (q.length < 2 || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideQuestion) setQuestion('');
    setSending(true);
    setError(null);

    try {
      const res = await askAssistant({ question: q, scope: s });
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        timestamp: new Date().toLocaleTimeString(),
        meta: res,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setError(err?.message || 'Unable to reach AI Assistant right now. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Store Assistant"
        description="Ask plain-English questions about verified sales forecasts, expiring batches, smart replenishment, and simulated strategy results."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'AI Assistant' },
        ]}
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-3 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            <Lock className="h-3.5 w-3.5" />
            Read-Only Mode
          </span>
        }
      />

      {/* Mandatory Limitation & Read-Only Notice */}
      <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/40 p-4 shadow-xs">
        <div className="flex items-start gap-3">
          <Info className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-amber-900 dark:text-amber-200">
            <span className="font-bold uppercase tracking-wider text-[11px] block">
              Assistant Limitation & Verification Notice
            </span>
            <p className="leading-relaxed">
              {status?.limitationNotice ||
                'This assistant explains verified system results and may make mistakes. Calculated backend figures are authoritative. It cannot modify stock, prices, labels, or sales.'}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Prompt Chips & Scope Selector */}
      <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <span>Quick Questions (Verified Backend Context):</span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="assistantScope" className="text-xs font-medium text-muted-foreground">
              Context Scope:
            </label>
            <select
              id="assistantScope"
              value={scope}
              onChange={(e) => setScope(e.target.value as AssistantScope)}
              className="text-xs rounded-md border border-input bg-background px-2.5 py-1.5 focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">All Store Data</option>
              <option value="FORECAST">Sales Forecast</option>
              <option value="REPLENISHMENT">Smart Replenishment</option>
              <option value="EXPIRY">Expiring Batches</option>
              <option value="SIMULATION">Strategy Simulation (SIMULATED)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.label}
              type="button"
              disabled={sending}
              onClick={() => handleSend(qp.question, qp.scope)}
              className="rounded-lg border border-border bg-muted/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 hover:border-emerald-300 px-3 py-1.5 text-xs font-medium text-foreground transition-colors disabled:opacity-50"
            >
              {qp.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-destructive/10 border border-destructive/20 p-3.5 text-destructive text-xs">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Chat Conversation Panel */}
      <div className="rounded-xl border border-border/80 bg-card shadow-xs flex flex-col min-h-[420px]">
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[540px]">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-700 dark:text-emerald-400 mb-3">
                <Bot className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">
                Ask about your shop&apos;s verified numbers
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mt-1 leading-relaxed">
                Select a quick question above or type your own question below. All figures are retrieved directly from PostgreSQL and validated before display.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-xl p-4 text-sm ${
                    msg.role === 'user'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-muted/50 border border-border/80 text-foreground'
                  }`}
                >
                  {/* Plain-text rendering only (never HTML injection) */}
                  <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>

                  {msg.role === 'assistant' && msg.meta && (
                    <div className="mt-3 pt-2.5 border-t border-border/60 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-mono bg-background px-2 py-0.5 rounded border">
                        Model: {msg.meta.model}
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {msg.meta.numberValidationPassed
                          ? 'Numbers Verified Against DB'
                          : 'Fallback Applied (Authoritative Facts)'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Read-Only
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="border-t border-border/80 p-4 flex items-center gap-3 bg-muted/20"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about tomorrow's forecast, expiring stock, or replenishment orders..."
            maxLength={600}
            disabled={sending}
            className="flex-1 rounded-lg border border-input bg-background px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <Button
            type="submit"
            disabled={sending || question.trim().length < 2}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
          >
            {sending ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {sending ? 'Thinking...' : 'Ask'}
          </Button>
        </form>
      </div>
    </div>
  );
}
