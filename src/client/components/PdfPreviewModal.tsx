import { useEffect, useState } from 'react';
import { Check, Download, Pencil, X } from 'lucide-react';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest, downloadProtectedFile, fetchProtectedBlobUrl } from '../lib/api.ts';
import type { PdfGeneration } from '../types.ts';
import { AlertBanner, Button, TextInput } from './ui/Primitives.tsx';

interface PdfPreviewModalProps {
  document: PdfGeneration | null;
  onClose: () => void;
  onRenamed?: (updated: PdfGeneration) => void;
}

export function PdfPreviewModal({ document, onClose, onRenamed }: PdfPreviewModalProps) {
  const { notify } = useToast();

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);

  useEffect(() => {
    if (!document) {
      setBlobUrl(null);
      setErrorMsg(null);
      setRenaming(false);
      return;
    }

    setDraftTitle(document.title);
    setRenaming(false);

    if (document.status === 'failed' || document.isExpired) {
      setBlobUrl(null);
      setErrorMsg(
        document.status === 'failed'
          ? document.errorMessage || 'Cette génération a échoué.'
          : 'Ce fichier PDF temporaire a expiré et n’est plus disponible pour l’aperçu.'
      );
      return;
    }

    let cancelled = false;
    let revokeFn: (() => void) | null = null;
    setLoading(true);
    setErrorMsg(null);
    setBlobUrl(null);

    fetchProtectedBlobUrl(`/api/v1/pdfs/${document.id}/preview`)
      .then(({ objectUrl, revoke }) => {
        if (cancelled) {
          revoke();
          return;
        }
        revokeFn = revoke;
        setBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Impossible de charger l’aperçu PDF.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (revokeFn) revokeFn();
    };
  }, [document]);

  useEffect(() => {
    if (!document) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingTitle) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [document, savingTitle, onClose]);

  if (!document) return null;

  const handleDownload = async () => {
    try {
      await downloadProtectedFile(`/api/v1/pdfs/${document.id}/download`, document.fileName);
    } catch (err) {
      notify('Téléchargement impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSaveRename = async () => {
    const clean = draftTitle.trim();
    if (!clean) {
      notify('Titre requis', 'error');
      return;
    }
    setSavingTitle(true);
    try {
      const res = await apiRequest<{ generation: PdfGeneration }>(`/api/v1/pdfs/${document.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: clean }),
      });
      setRenaming(false);
      onRenamed?.(res.generation);
      notify('Document renommé', 'success', res.generation.fileName);
    } catch (err) {
      notify('Renommage impossible', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingTitle(false);
    }
  };

  return (
    <div
      className="flow-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#0B3137]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-modal-title"
      onClick={() => {
        if (!savingTitle) onClose();
      }}
    >
      <div
        className="flow-modal-in w-full max-w-5xl bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden flex flex-col max-h-[92vh] shadow-[0_20px_50px_rgba(11,49,55,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#E3ECEC] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            {renaming ? (
              <div className="flex items-center gap-2 max-w-md">
                <TextInput
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveRename();
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      setRenaming(false);
                      setDraftTitle(document.title);
                    }
                  }}
                  aria-label="Nouveau titre du document"
                  autoFocus
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={savingTitle}
                  onClick={handleSaveRename}
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Enregistrer</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={savingTitle}
                  onClick={() => {
                    setRenaming(false);
                    setDraftTitle(document.title);
                  }}
                >
                  Annuler
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <h3
                  id="pdf-preview-modal-title"
                  className="font-display text-sm font-semibold text-[#0D2B30] truncate"
                >
                  {document.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setRenaming(true)}
                  title="Renommer ce document"
                  aria-label="Renommer ce document"
                  className="p-1 text-[#6C8489] hover:text-[#0D2B30] hover:bg-[#EAF2F2] rounded-lg transition-colors shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            )}
            <p className="text-[11px] font-mono text-[#557075] mt-0.5 truncate">
              {document.fileName} · {document.pageFormat || 'A4'} ·{' '}
              {document.orientation === 'landscape' ? 'Paysage' : 'Portrait'} ·{' '}
              {(document.fileSizeBytes / 1024).toFixed(1)} Ko · {document.pageCount} page(s)
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {document.status === 'completed' && !document.isExpired && (
              <Button variant="primary" size="sm" onClick={handleDownload}>
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Télécharger</span>
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’aperçu"
              className="p-1.5 text-[#557075] hover:text-[#0D2B30] hover:bg-[#EAF2F2] rounded-lg transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-[#EAF2F2] flex-1 overflow-auto">
          {loading ? (
            <div className="h-[68vh] bg-white border border-[#DCE7E7] rounded-xl flex items-center justify-center">
              <div className="text-center space-y-2">
                <div className="w-8 h-8 mx-auto rounded-lg bg-[#EAF2F2] animate-pulse" />
                <p className="text-xs text-[#557075]">Chargement du document PDF...</p>
              </div>
            </div>
          ) : errorMsg ? (
            <AlertBanner variant="error" title="Aperçu indisponible">
              {errorMsg}
            </AlertBanner>
          ) : blobUrl ? (
            <iframe
              src={blobUrl}
              title={`Aperçu PDF — ${document.title}`}
              className="w-full h-[70vh] bg-white border border-[#DCE7E7] rounded-xl"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
