import dotenv from 'dotenv';

dotenv.config();

export type NodeEnv = 'development' | 'test' | 'production';

const VALID_NODE_ENVS: readonly NodeEnv[] = ['development', 'test', 'production'];

const failConfig = (issues: string[]): never => {
  console.error(`Invalid environment configuration:\n${issues.map((i) => ` - ${i}`).join('\n')}`);
  process.exit(1);
};

const parseNodeEnv = (raw: string | undefined, issues: string[]): NodeEnv => {
  if (!raw || raw.trim() === '') {
    return 'development';
  }
  const value = raw.trim() as NodeEnv;
  if (!VALID_NODE_ENVS.includes(value)) {
    issues.push(`NODE_ENV: must be one of ${VALID_NODE_ENVS.join(', ')}`);
    return 'development';
  }
  return value;
};

const parsePort = (raw: string | undefined, issues: string[]): number => {
  if (!raw || raw.trim() === '') {
    return 5000;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    issues.push('PORT: must be an integer between 1 and 65535');
    return 5000;
  }
  return parsed;
};

const parseRequiredSecret = (
  name: string,
  raw: string | undefined,
  issues: string[]
): string => {
  const value = raw?.trim() ?? '';
  if (!value) {
    issues.push(`${name}: is required`);
  }
  return value;
};

const parseCorsOrigins = (
  raw: string | undefined,
  nodeEnv: NodeEnv,
  issues: string[]
): readonly string[] => {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) {
    if (nodeEnv === 'production') {
      issues.push('CORS_ORIGINS: must be explicitly configured in production');
      return [];
    }
    return ['http://localhost:3000'];
  }

  const origins = trimmed
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (origins.length === 0 && nodeEnv === 'production') {
    issues.push('CORS_ORIGINS: must contain at least one valid origin in production');
  }

  return origins;
};

const parseUrlWithFallback = (
  name: string,
  raw: string | undefined,
  fallback: string,
  nodeEnv: NodeEnv,
  issues: string[],
  requireInProd = true
): string => {
  const value = raw?.trim() ?? '';
  if (!value) {
    if (nodeEnv === 'production' && requireInProd) {
      issues.push(`${name}: must be explicitly configured in production`);
      return '';
    }
    return fallback;
  }

  try {
    new URL(value);
    return value.replace(/\/+$/, '');
  } catch {
    issues.push(`${name}: must be a valid URL`);
    return fallback;
  }
};

const parseTrustProxy = (raw: string | undefined, issues: string[]): boolean => {
  if (!raw || raw.trim() === '') {
    return false;
  }
  const value = raw.trim().toLowerCase();
  if (value !== 'true' && value !== 'false') {
    issues.push('TRUST_PROXY: must be "true" or "false"');
    return false;
  }
  return value === 'true';
};

const parseBooleanWithDefault = (
  name: string,
  raw: string | undefined,
  fallback: boolean,
  issues: string[]
): boolean => {
  if (!raw || raw.trim() === '') {
    return fallback;
  }
  const value = raw.trim().toLowerCase();
  if (value !== 'true' && value !== 'false') {
    issues.push(`${name}: must be "true" or "false"`);
    return fallback;
  }
  return value === 'true';
};

const parseOptionalUrl = (
  name: string,
  raw: string | undefined,
  fallback: string,
  issues: string[]
): string => {
  const value = raw?.trim() ?? '';
  if (!value) {
    return fallback;
  }
  try {
    new URL(value);
    return value.replace(/\/+$/, '');
  } catch {
    issues.push(`${name}: must be a valid URL`);
    return fallback;
  }
};

const issues: string[] = [];

const NODE_ENV = parseNodeEnv(process.env.NODE_ENV, issues);
const PORT = parsePort(process.env.PORT, issues);
const DATABASE_URL = parseRequiredSecret('DATABASE_URL', process.env.DATABASE_URL, issues);
const CORS_ORIGINS = parseCorsOrigins(process.env.CORS_ORIGINS, NODE_ENV, issues);
const BETTER_AUTH_URL = parseUrlWithFallback(
  'BETTER_AUTH_URL',
  process.env.BETTER_AUTH_URL,
  'http://localhost:3000',
  NODE_ENV,
  issues,
  true
);
const BETTER_AUTH_JWKS_URL = parseUrlWithFallback(
  'BETTER_AUTH_JWKS_URL',
  process.env.BETTER_AUTH_JWKS_URL,
  `${BETTER_AUTH_URL}/api/auth/jwks`,
  NODE_ENV,
  issues,
  false
);
const AUTH_INTERNAL_URL = parseUrlWithFallback(
  'AUTH_INTERNAL_URL',
  process.env.AUTH_INTERNAL_URL,
  BETTER_AUTH_URL,
  NODE_ENV,
  issues,
  false
);
const AUTH_INTERNAL_SECRET = process.env.AUTH_INTERNAL_SECRET?.trim() ?? '';

if (!AUTH_INTERNAL_SECRET && NODE_ENV === 'production') {
  issues.push('AUTH_INTERNAL_SECRET: must be explicitly configured in production');
}

const TRUST_PROXY = parseTrustProxy(process.env.TRUST_PROXY, issues);
const WEB_URL = parseUrlWithFallback(
  'WEB_URL',
  process.env.WEB_URL,
  BETTER_AUTH_URL,
  NODE_ENV,
  issues,
  false
);

const apiBaseFallback = `http://localhost:${PORT}`;
const SSLCOMMERZ = {
  IS_SANDBOX: parseBooleanWithDefault(
    'SSLCOMMERZ_IS_SANDBOX',
    process.env.SSLCOMMERZ_IS_SANDBOX,
    true,
    issues
  ),
  STORE_ID: process.env.SSLCOMMERZ_STORE_ID?.trim() ?? '',
  STORE_PASSWORD: process.env.SSLCOMMERZ_STORE_PASSWORD?.trim() ?? '',
  SUCCESS_URL: parseOptionalUrl(
    'SSLCOMMERZ_SUCCESS_URL',
    process.env.SSLCOMMERZ_SUCCESS_URL,
    `${apiBaseFallback}/api/v1/payments/sslcommerz/success`,
    issues
  ),
  FAIL_URL: parseOptionalUrl(
    'SSLCOMMERZ_FAIL_URL',
    process.env.SSLCOMMERZ_FAIL_URL,
    `${apiBaseFallback}/api/v1/payments/sslcommerz/fail`,
    issues
  ),
  CANCEL_URL: parseOptionalUrl(
    'SSLCOMMERZ_CANCEL_URL',
    process.env.SSLCOMMERZ_CANCEL_URL,
    `${apiBaseFallback}/api/v1/payments/sslcommerz/cancel`,
    issues
  ),
  IPN_URL: parseOptionalUrl(
    'SSLCOMMERZ_IPN_URL',
    process.env.SSLCOMMERZ_IPN_URL,
    `${apiBaseFallback}/api/v1/payments/sslcommerz/ipn`,
    issues
  ),
} as const;

if (issues.length > 0) {
  failConfig(issues);
}

export const env = {
  NODE_ENV,
  PORT,
  DATABASE_URL,
  CORS_ORIGINS,
  BETTER_AUTH_URL,
  BETTER_AUTH_JWKS_URL,
  AUTH_INTERNAL_URL,
  AUTH_INTERNAL_SECRET,
  TRUST_PROXY,
  WEB_URL,
  SSLCOMMERZ,
} as const;

export default env;
