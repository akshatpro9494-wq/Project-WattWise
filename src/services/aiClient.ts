import { auth } from '../lib/firebase';
import type {
  AiAnalyzeApiResponse,
  AiStatusResponse,
  AiTaskType,
  AppLanguage,
} from '../types/energy';
import type { NonIdentifyingAiPayload } from '../engine/aiValidation';

export async function fetchAiServerStatus(): Promise<AiStatusResponse> {
  try {
    const res = await fetch('/api/ai/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return {
        configured: false,
        providerType: null,
        modelConfigured: false,
        maxRequestsPerMinute: 10,
      };
    }
    const data = (await res.json()) as Partial<AiStatusResponse>;
    return {
      configured: data.configured === true,
      providerType:
        data.providerType === 'openai_compatible' || data.providerType === 'anthropic_compatible'
          ? data.providerType
          : null,
      modelConfigured: data.modelConfigured === true,
      maxRequestsPerMinute:
        typeof data.maxRequestsPerMinute === 'number' && Number.isFinite(data.maxRequestsPerMinute)
          ? data.maxRequestsPerMinute
          : 10,
    };
  } catch {
    return {
      configured: false,
      providerType: null,
      modelConfigured: false,
      maxRequestsPerMinute: 10,
    };
  }
}

export async function requestAiExplanation(params: {
  siteId: string;
  task: AiTaskType;
  language: AppLanguage;
  payload: NonIdentifyingAiPayload;
}): Promise<AiAnalyzeApiResponse> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    return {
      ok: false,
      code: 'UNAUTHENTICATED',
      error:
        'Sign in with a verified account to request optional AI explanations. Anonymous demo mode uses deterministic analysis only.',
    };
  }

  let idToken: string;
  try {
    idToken = await currentUser.getIdToken();
  } catch {
    return {
      ok: false,
      code: 'UNAUTHENTICATED',
      error: 'Could not read your session token. Please sign in again.',
    };
  }

  try {
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(params),
    });

    const data = (await res.json()) as AiAnalyzeApiResponse;
    return data;
  } catch {
    return {
      ok: false,
      code: 'PROVIDER_ERROR',
      error:
        'Unable to reach the WattWise analysis endpoint. Check your connection — deterministic recommendations remain fully available.',
    };
  }
}
