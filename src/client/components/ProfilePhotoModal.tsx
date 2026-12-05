import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest } from '../lib/api.ts';
import type { User } from '../types.ts';
import { AlertBanner, Button } from './ui/Primitives.tsx';
import { UserAvatar } from './UserAvatar.tsx';

interface ProfilePhotoModalProps {
  open: boolean;
  onClose: () => void;
}

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MAX_SOURCE_FILE_BYTES = 10 * 1024 * 1024;
const TARGET_AVATAR_PX = 256;

async function processAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Format non pris en charge. Choisissez une image PNG, JPG ou WebP.');
  }
  if (file.size > MAX_SOURCE_FILE_BYTES) {
    throw new Error('Le fichier dépasse la limite de 10 Mo.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de lire ce fichier image.'));
      image.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_AVATAR_PX;
    canvas.height = TARGET_AVATAR_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Traitement d’image indisponible dans ce navigateur.');
    }

    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.max(0, (img.naturalWidth - side) / 2);
    const sy = Math.max(0, (img.naturalHeight - side) / 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, TARGET_AVATAR_PX, TARGET_AVATAR_PX);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_AVATAR_PX, TARGET_AVATAR_PX);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (dataUrl.length > 210_000) {
      return canvas.toDataURL('image/jpeg', 0.7);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ProfilePhotoModal({ open, onClose }: ProfilePhotoModalProps) {
  const { user, setUser } = useAuth();
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draftAvatar, setDraftAvatar] = useState<string>(user?.avatarUrl || '');
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraftAvatar(user?.avatarUrl || '');
      setError(null);
    }
  }, [open, user?.avatarUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open || !user) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setProcessing(true);
    try {
      const compressed = await processAvatarFile(file);
      setDraftAvatar(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la lecture de l’image.');
    } finally {
      setProcessing(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/avatar', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: draftAvatar }),
      });
      setUser(res.user);
      notify(
        draftAvatar ? 'Photo de profil mise à jour' : 'Photo de profil supprimée',
        'success'
      );
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Impossible d’enregistrer la photo.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = draftAvatar !== (user.avatarUrl || '');

  return (
    <div
      className="flow-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B3137]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-photo-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="flow-modal-in w-full max-w-md bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-4 shadow-[0_20px_48px_rgba(11,49,55,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#0D4A52]" strokeWidth={1.75} />
            <h3
              id="profile-photo-modal-title"
              className="font-display text-sm font-semibold text-[#0D2B30]"
            >
              Ma photo
            </h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fermer"
            className="p-1 -m-1 text-[#6C8489] hover:text-[#0D2B30] hover:bg-[#EAF2F2] rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-4 py-2">
          <UserAvatar fullName={user.fullName} avatarUrl={draftAvatar} size="lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm font-medium text-[#0D2B30] truncate">{user.fullName}</p>
            <p className="text-xs text-[#557075] leading-relaxed">
              Formats acceptés : PNG, JPG ou WebP. Recadrage carré automatique.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <Button
                variant="secondary"
                size="sm"
                disabled={processing || saving}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{processing ? 'Chargement...' : 'Choisir une photo'}</span>
              </Button>
              {draftAvatar && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={processing || saving}
                  onClick={() => setDraftAvatar('')}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Supprimer</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {error && (
          <AlertBanner variant="error" onDismiss={() => setError(null)}>
            {error}
          </AlertBanner>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E3ECEC]">
          <Button variant="secondary" size="sm" disabled={saving} onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={saving || processing || !hasChanges}
            onClick={handleSave}
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </div>
      </div>
    </div>
  );
}
