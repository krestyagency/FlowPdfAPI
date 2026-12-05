import crypto from 'node:crypto';
import { sanitizeErrorText } from './dbError.ts';
import { logger } from './logger.ts';
import { assertSafeUrlAsync } from './ssrfGuard.ts';

export interface WebhookDispatchResult {
  delivered: boolean;
  attempts: number;
  statusCode?: number;
  errorMessage?: string | null;
}

export function computeWebhookSignature(payloadJson: string, secret: string): string {
  const hmac = crypto.createHmac('sha256', secret).update(payloadJson, 'utf8').digest('hex');
  return `sha256=${hmac}`;
}

export async function dispatchBatchWebhook(opts: {
  webhookUrl: string;
  webhookSecret: string;
  event: 'batch.completed' | 'batch.failed';
  payload: Record<string, unknown>;
  maxAttempts?: number;
}): Promise<WebhookDispatchResult> {
  const maxAttempts = Math.min(3, Math.max(1, opts.maxAttempts ?? 2));
  const payloadJson = JSON.stringify(opts.payload);
  const signature = opts.webhookSecret
    ? computeWebhookSignature(payloadJson, opts.webhookSecret)
    : '';

  let lastError: string | null = null;
  let lastStatus: number | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      // Enforce SSRF protection on every outbound delivery attempt
      await assertSafeUrlAsync(opts.webhookUrl);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'FlowPDF-API-Webhook/1.0',
        'X-FlowPDF-Event': opts.event,
      };
      if (signature) {
        headers['X-FlowPDF-Signature'] = signature;
      }

      const response = await fetch(opts.webhookUrl, {
        method: 'POST',
        headers,
        body: payloadJson,
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      });

      lastStatus = response.status;
      if (response.ok) {
        return {
          delivered: true,
          attempts: attempt,
          statusCode: response.status,
          errorMessage: null,
        };
      }

      if (response.status >= 300 && response.status < 400) {
        lastError = `Redirection HTTP ${response.status} non suivie pour sécurité webhook.`;
        break;
      }

      lastError = `Réponse HTTP ${response.status} reçue du serveur cible.`;
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        break;
      }
    } catch (err) {
      lastError = sanitizeErrorText(
        err instanceof Error ? err.message : 'Erreur réseau lors de l’envoi du webhook.'
      );
      if (lastError.includes('SSRF') || lastError.includes('interdite') || lastError.includes('bloquée')) {
        break;
      }
    }

    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }

  logger.warn('Échec de livraison du webhook batch', {
    event: opts.event,
    statusCode: lastStatus,
    error: lastError,
  });

  return {
    delivered: false,
    attempts: maxAttempts,
    statusCode: lastStatus,
    errorMessage: lastError,
  };
}
