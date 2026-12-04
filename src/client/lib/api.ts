let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'FlowPDF');

  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let errorMessage = `Erreur HTTP ${response.status}`;
    let errorCode = 'API_ERROR';
    try {
      const payload = (await response.json()) as { error?: string; code?: string };
      if (payload.error) errorMessage = payload.error;
      if (payload.code) errorCode = payload.code;
    } catch {
      // Non-JSON response
    }
    throw new ApiClientError(response.status, errorMessage, errorCode);
  }

  return (await response.json()) as T;
}

export async function downloadProtectedFile(path: string, fallbackFileName: string) {
  const headers = new Headers({ 'X-Requested-With': 'FlowPDF' });
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const response = await fetch(path, {
    method: 'GET',
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let errorMessage = `Téléchargement impossible (${response.status})`;
    try {
      const err = (await response.json()) as { error?: string };
      if (err.error) errorMessage = err.error;
    } catch {
      // ignore
    }
    throw new ApiClientError(response.status, errorMessage);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fallbackFileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function fetchProtectedBlobUrl(path: string): Promise<{
  objectUrl: string;
  revoke: () => void;
}> {
  const headers = new Headers({ 'X-Requested-With': 'FlowPDF' });
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const response = await fetch(path, {
    method: 'GET',
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let errorMessage = `Aperçu impossible (${response.status})`;
    let errorCode = 'PREVIEW_ERROR';
    try {
      const err = (await response.json()) as { error?: string; code?: string };
      if (err.error) errorMessage = err.error;
      if (err.code) errorCode = err.code;
    } catch {
      // ignore
    }
    throw new ApiClientError(response.status, errorMessage, errorCode);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  return {
    objectUrl,
    revoke: () => URL.revokeObjectURL(objectUrl),
  };
}
