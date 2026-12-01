/**
 * Pure validation utilities for AI Assistant output grounding and prompt-injection safety (FR-057).
 */

export interface NumberValidationResult {
  passed: boolean;
  ungroundedNumbers: string[];
}

/**
 * Strips control characters and normalizes untrusted text (e.g., product names or user questions)
 * before embedding into delimited prompt blocks.
 */
export function sanitizeUntrustedText(input: string, maxLength = 300): string {
  return String(input || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/<\/?(system|verified_data|user_question|instruction)[^>]*>/gi, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Recursively collects all numeric values (and formatted variants) from a verified facts object.
 */
export function collectAllowedNumbers(facts: unknown): Set<number> {
  const allowed = new Set<number>();

  // Common calendar/structural constants (list numbers 1..10, 95% CI, 100%)
  for (let i = 0; i <= 31; i++) {
    allowed.add(i);
  }
  allowed.add(95);
  allowed.add(100);
  allowed.add(2025);
  allowed.add(2026);
  allowed.add(2027);

  function walk(val: unknown) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      allowed.add(val);
      allowed.add(Math.round(val));
      allowed.add(Number(val.toFixed(1)));
      allowed.add(Number(val.toFixed(2)));
      allowed.add(Number(val.toFixed(3)));
      return;
    }
    if (typeof val === 'string') {
      const matches = val.match(/\d+(?:,\d{3})*(?:\.\d+)?/g);
      if (matches) {
        for (const m of matches) {
          const parsed = Number(m.replace(/,/g, ''));
          if (Number.isFinite(parsed)) {
            allowed.add(parsed);
            allowed.add(Math.round(parsed));
            allowed.add(Number(parsed.toFixed(1)));
            allowed.add(Number(parsed.toFixed(2)));
          }
        }
      }
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) walk(item);
      return;
    }
    if (val && typeof val === 'object') {
      for (const v of Object.values(val)) walk(v);
    }
  }

  walk(facts);
  return allowed;
}

/**
 * Validates that numeric figures cited in the AI model's reply exist in the verified backend facts.
 * Rejects/flags replies that invent financial or quantity numbers.
 */
export function validateGroundedNumbers(
  replyText: string,
  verifiedFacts: unknown,
): NumberValidationResult {
  const allowed = collectAllowedNumbers(verifiedFacts);
  const rawTokens = replyText.match(/\b\d+(?:,\d{3})*(?:\.\d+)?\b/g) || [];
  const ungrounded: string[] = [];

  for (const token of rawTokens) {
    const num = Number(token.replace(/,/g, ''));
    if (!Number.isFinite(num)) continue;

    // Check exact match or within small rounding tolerance (0.05) against allowed numbers
    let matched = allowed.has(num);
    if (!matched) {
      for (const a of allowed) {
        if (Math.abs(a - num) <= 0.05) {
          matched = true;
          break;
        }
      }
    }

    if (!matched) {
      ungrounded.push(token);
    }
  }

  return {
    passed: ungrounded.length === 0,
    ungroundedNumbers: Array.from(new Set(ungrounded)),
  };
}
