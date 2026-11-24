import { describe, it, expect } from 'vitest';
import { sanitizeCsvField, generateCsv } from './csv-sanitizer.js';

describe('CSV Formula Injection Defense (CWE-1236)', () => {
  it('neutralizes dangerous formula trigger characters (=, +, -, @, tab, CR)', () => {
    // Attack payloads that execute macros or formulas in Excel/LibreOffice
    expect(sanitizeCsvField('=cmd|/C calc!A0')).toBe("'=cmd|/C calc!A0");
    expect(sanitizeCsvField('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvField('-5+2')).toBe("'-5+2");
    expect(sanitizeCsvField('@SUM(A1:A10)')).toBe("'@SUM(A1:A10)");
    expect(sanitizeCsvField('@SUM(1,2)')).toBe('"\'@SUM(1,2)"'); // also quoted due to comma
    expect(sanitizeCsvField('\tTAB_PREFIX')).toBe("'\tTAB_PREFIX");
  });

  it('leaves standard numbers, strings, and dates untouched without prefixing', () => {
    expect(sanitizeCsvField('Tomato')).toBe('Tomato');
    expect(sanitizeCsvField('SKU-12345')).toBe('SKU-12345');
    expect(sanitizeCsvField(250.75)).toBe('250.75');
    expect(sanitizeCsvField('2026-11-24')).toBe('2026-11-24');
    expect(sanitizeCsvField('')).toBe('');
    expect(sanitizeCsvField(null)).toBe('');
    expect(sanitizeCsvField(undefined)).toBe('');
  });

  it('properly quotes fields containing commas, quotes, or newlines per RFC 4180', () => {
    expect(sanitizeCsvField('Colombo, Sri Lanka')).toBe('"Colombo, Sri Lanka"');
    expect(sanitizeCsvField('Special "Grade A" Produce')).toBe('"Special ""Grade A"" Produce"');
    expect(sanitizeCsvField('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
  });

  it('generates well-formed CSV rows and headers', () => {
    const headers = ['Product', 'Price', 'Formula'];
    const rows = [
      ['Carrot', 150, '=1+1'],
      ['Cabbage, Fresh', 200, 'Normal'],
    ];

    const csv = generateCsv(headers, rows);
    expect(csv).toBe(
      'Product,Price,Formula\r\nCarrot,150,\'=1+1\r\n"Cabbage, Fresh",200,Normal',
    );
  });
});
