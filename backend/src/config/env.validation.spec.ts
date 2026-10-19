import { describe, it, expect } from 'vitest';
import { validate, Environment } from './env.validation.js';

describe('Environment Validation', () => {
  const validConfig = {
    NODE_ENV: Environment.Development,
    PORT: 4000,
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test_db',
    SESSION_SECRET: 'a_very_long_secure_secret_with_at_least_32_characters',
    FRONTEND_ORIGIN: 'http://localhost:3000',
    ML_SERVICE_URL: 'http://localhost:8000',
    ML_SERVICE_KEY: 'internal_secret_ml_key',
  };

  it('should successfully validate valid configuration', () => {
    const validated = validate(validConfig);
    expect(validated.PORT).toBe(4000);
    expect(validated.DATABASE_URL).toBe(validConfig.DATABASE_URL);
  });

  it('should throw an error if DATABASE_URL is missing', () => {
    const invalidConfig = { ...validConfig };
    delete (invalidConfig as Record<string, unknown>).DATABASE_URL;

    expect(() => validate(invalidConfig)).toThrow(
      /DATABASE_URL is required/,
    );
  });

  it('should throw an error if SESSION_SECRET is too short (< 32 characters)', () => {
    const invalidConfig = { ...validConfig, SESSION_SECRET: 'short_secret' };

    expect(() => validate(invalidConfig)).toThrow(
      /SESSION_SECRET must be at least 32 characters long/,
    );
  });

  it('should throw an error if FRONTEND_ORIGIN is missing', () => {
    const invalidConfig = { ...validConfig };
    delete (invalidConfig as Record<string, unknown>).FRONTEND_ORIGIN;

    expect(() => validate(invalidConfig)).toThrow(
      /FRONTEND_ORIGIN is required/,
    );
  });

  it('should throw an error if ML_SERVICE_URL is missing', () => {
    const invalidConfig = { ...validConfig };
    delete (invalidConfig as Record<string, unknown>).ML_SERVICE_URL;

    expect(() => validate(invalidConfig)).toThrow(
      /ML_SERVICE_URL is required/,
    );
  });

  it('should throw an error if ML_SERVICE_KEY is missing', () => {
    const invalidConfig = { ...validConfig };
    delete (invalidConfig as Record<string, unknown>).ML_SERVICE_KEY;

    expect(() => validate(invalidConfig)).toThrow(
      /ML_SERVICE_KEY is required/,
    );
  });
});
