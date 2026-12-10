import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';

interface GoogleSignInButtonProps {
  onError?: (message: string | null) => void;
  label?: string;
  disabled?: boolean;
}

function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function GoogleSignInButton({
  onError,
  label = 'Continuer avec Google',
  disabled = false,
}: GoogleSignInButtonProps) {
  const { refreshUser } = useAuth();
  const { notify } = useToast();
  const { navigate } = useRouter();
  const [loading, setLoading] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const clearPopupWatcher = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    popupRef.current = null;
  };

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; error?: string } | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        clearPopupWatcher();
        try {
          await refreshUser();
          notify('Connexion Google réussie', 'success');
          navigate('/dashboard', true);
        } catch {
          onError?.('Connexion établie, veuillez rafraîchir la page.');
        } finally {
          setLoading(false);
        }
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        clearPopupWatcher();
        setLoading(false);
        onError?.(data.error || 'Échec de l’authentification Google.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      clearPopupWatcher();
    };
  }, [navigate, notify, onError, refreshUser]);

  const handleClick = async () => {
    if (loading || disabled) return;
    onError?.(null);
    setLoading(true);

    const usePopup = isEmbeddedIframe();
    let popup: Window | null = null;

    if (usePopup) {
      // Open synchronously inside the click handler so browser popup blockers allow it.
      popup = window.open(
        'about:blank',
        'flowpdf_google_oauth',
        'width=520,height=640,scrollbars=yes,resizable=yes'
      );
      if (!popup) {
        setLoading(false);
        onError?.('Veuillez autoriser les fenêtres pop-up pour vous connecter avec Google.');
        return;
      }
      popupRef.current = popup;
      pollTimerRef.current = window.setInterval(() => {
        if (popupRef.current && popupRef.current.closed) {
          clearPopupWatcher();
          setLoading(false);
        }
      }, 500);
    }

    try {
      const flow = usePopup ? 'popup' : 'redirect';
      const res = await apiRequest<{ url: string; flow: 'redirect' | 'popup' }>(
        `/api/auth/google/url?flow=${flow}`
      );

      if (usePopup && popup) {
        if (popup.closed) {
          clearPopupWatcher();
          setLoading(false);
          return;
        }
        popup.location.replace(res.url);
      } else {
        window.location.assign(res.url);
      }
    } catch (err) {
      if (popup && !popup.closed) {
        popup.close();
      }
      clearPopupWatcher();
      setLoading(false);
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Impossible de démarrer la connexion avec Google.';
      onError?.(msg);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading || disabled}
      className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#CFE0E0] bg-white px-4 py-2.5 text-sm font-medium text-[#0D2B30] shadow-xs transition-colors hover:bg-[#F5FAFA] hover:border-[#A9C7C7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.23 1.15-3.25 0-6.01-2.19-7-5.14H1.01v3.14C3.03 21.15 7.21 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5 14c-.25-.72-.39-1.49-.39-2.29s.14-1.57.39-2.29V6.28H1.01A11.98 11.98 0 0 0 0 11.71c0 1.93.46 3.76 1.01 5.43L5 14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.85 1.01 6.86L5 10c.99-2.95 3.75-5.25 7-5.25Z"
        />
      </svg>
      <span>{loading ? 'Redirection vers Google...' : label}</span>
    </button>
  );
}
