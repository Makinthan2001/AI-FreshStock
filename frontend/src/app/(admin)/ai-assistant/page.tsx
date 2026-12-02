'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Info,
  Loader2,
  Lock,
  Send,
} from 'lucide-react';
import {
  askAssistant,
  AssistantAnswerResponse,
  AssistantScope,
  AssistantStatusResponse,
  getAssistantStatus,
} from '@/lib/api/assistant';
import { SafeMarkdown } from '@/components/assistant/SafeMarkdown';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: AssistantAnswerResponse;
}

const QUICK_QUESTIONS: Array<{ label: string; scope: AssistantScope }> = [
  { label: 'Which products are low in stock?', scope: 'ALL' },
  { label: "What are today's top-selling vegetables?", scope: 'ALL' },
  { label: 'Which products are at expiry risk?', scope: 'ALL' },
  { label: 'What should I reorder?', scope: 'ALL' },
  { label: 'Summarize recent sales.', scope: 'ALL' },
];

export default function AiAssistantPage() {
  const [status, setStatus] = useState<AssistantStatusResponse | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getAssistantStatus()
      .then(setStatus)
      .catch(() => {
        // Non-blocking status check
      });
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (overrideQuestion?: string, overrideScope?: AssistantScope) => {
    const q = (overrideQuestion ?? question).trim();
    const s = overrideScope ?? 'ALL';
    if (!q || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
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
        meta: res,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setError(err?.message || 'Unable to reach AI Assistant right now. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-9rem)] min-h-[460px] max-w-3xl mx-auto w-full bg-background">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur-xs flex items-center justify-between gap-2 py-2.5 border-b border-border/70 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-foreground tracking-tight truncate">
            AI Assistant
          </h1>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-medium text-blue-700 shrink-0">
            <Lock className="h-3 w-3" />
            READ-ONLY
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowInfo((prev) => !prev)}
              aria-label="Assistant info"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-blue-700 hover:bg-blue-50 transition-colors"
            >
              <Info className="h-4 w-4" />
            </button>
            {showInfo && (
              <div className="absolute right-0 mt-1.5 z-30 w-64 rounded-lg border border-border bg-white dark:bg-card p-3 shadow-lg text-xs text-muted-foreground space-y-1">
                <div className="font-medium text-foreground">
                  Model: <span className="font-mono">{status?.model || 'gpt-4o-mini'}</span>
                </div>
                <p className="leading-snug">
                  {status?.limitationNotice ||
                    'Read-only assistant over verified PostgreSQL data. Cannot modify store records.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Conversation Area */}
      <div className="flex-1 overflow-y-auto py-4 px-1 space-y-5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3">
            <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mb-3">
              <Bot className="h-5 w-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              How can I help you today?
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 max-w-md">
              Ask me about your inventory, sales, forecasts, and replenishment.
            </p>

            {/* Compact Quick Questions */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 max-w-xl">
              {QUICK_QUESTIONS.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  disabled={sending}
                  onClick={() => handleSend(qp.label, qp.scope)}
                  className="rounded-full border border-blue-200/80 bg-white dark:bg-card hover:bg-blue-50 hover:border-blue-400 px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors disabled:opacity-50"
                >
                  {qp.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-br-sm bg-blue-600 text-white px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap">
                    {msg.text}
                  </div>
                ) : (
                  <div className="max-w-[94%] sm:max-w-[85%] space-y-1.5">
                    <div className="flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0 mt-0.5">
                        <Bot className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <SafeMarkdown text={msg.text} />

                        {msg.meta && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
                            <span className="font-mono">{msg.meta.model}</span>
                            {msg.meta.numberValidationPassed && (
                              <span className="inline-flex items-center gap-1 text-blue-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Verified
                              </span>
                            )}
                            {msg.meta.usedFallback && (
                              <span className="inline-flex items-center gap-1 text-amber-700">
                                <AlertTriangle className="h-3 w-3" />
                                Fallback applied
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
                <span>Thinking...</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-destructive text-xs shrink-0">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Bottom Chat Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="shrink-0 pt-2 pb-1"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-blue-200 bg-white dark:bg-card px-3.5 py-2 shadow-xs focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20">
          <textarea
            rows={1}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything about your business..."
            maxLength={600}
            disabled={sending}
            className="flex-1 resize-none bg-transparent py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none max-h-36 overflow-y-auto"
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={sending || question.trim().length === 0}
            className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-40 disabled:pointer-events-none shrink-0 mb-0.5"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
