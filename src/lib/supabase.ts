import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfigStatus {
  configured: boolean;
  missingVars: string[];
  invalidReason: string | null;
  urlPreview: string | null;
}

const PLACEHOLDER_TOKENS = [
  'your-project-ref',
  'your-public-anon-key',
  'replace-with',
  'example.supabase.co',
];

function isPlaceholderValue(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return PLACEHOLDER_TOKENS.some((token) => lower.includes(token));
}

function isValidSupabaseUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const missingVars: string[] = [];

  if (!rawUrl || isPlaceholderValue(rawUrl)) {
    missingVars.push('VITE_SUPABASE_URL');
  }
  if (!rawAnonKey || isPlaceholderValue(rawAnonKey)) {
    missingVars.push('VITE_SUPABASE_ANON_KEY');
  }

  if (missingVars.length > 0) {
    return {
      configured: false,
      missingVars,
      invalidReason: null,
      urlPreview: null,
    };
  }

  if (!isValidSupabaseUrl(rawUrl)) {
    return {
      configured: false,
      missingVars: [],
      invalidReason: 'VITE_SUPABASE_URL must be a valid http(s) URL.',
      urlPreview: null,
    };
  }

  return {
    configured: true,
    missingVars: [],
    invalidReason: null,
    urlPreview: rawUrl,
  };
}

export const supabaseConfigStatus = getSupabaseConfigStatus();
export const isSupabaseConfigured = supabaseConfigStatus.configured;

/**
 * Only public browser-safe credentials (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY)
 * are ever read by this client. Returns null when Supabase is not configured.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

/**
 * Computes the OAuth callback URL dynamically from the active application origin.
 * Never hardcodes temporary preview URLs into application logic.
 */
export function getOAuthCallbackUrl(): string {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return '/auth/callback';
  }
  return `${window.location.origin}/auth/callback`;
}

export function isEmbeddedInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}
