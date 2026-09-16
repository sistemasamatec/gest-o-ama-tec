import React, { useState, useRef } from 'react';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../firebase';
import { Camera, Upload, Trash2, Image as ImageIcon, Loader2, AlertCircle, Eye, RefreshCw } from 'lucide-react';

export interface ImageUploaderProps {
  moduleType: 'stock' | 'patrimony';
  companyId: string;
  entityId?: string;
  currentImageUrl?: string;
  currentImagePath?: string;
  disabled?: boolean;
  onImageUploaded: (url: string, path: string) => void;
  onImageRemoved: () => void;
  label?: string;
  allowCamera?: boolean;
}

/**
 * Utility to compress an image file client-side before uploading.
 * Max dimensions 1600x1600 to preserve clarity of labels, serial numbers, and barcodes.
 */
async function compressImage(file: File, maxWidth = 1600, maxHeight = 1600, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context not available'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Erro ao comprimir a imagem'));
            }
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => reject(new Error('Erro ao carregar ficheiro de imagem'));
    };
    reader.onerror = () => reject(new Error('Erro ao ler o ficheiro'));
  });
}

export function ImageUploader({
  moduleType,
  companyId,
  entityId,
  currentImageUrl,
  currentImagePath,
  disabled = false,
  onImageUploaded,
  onImageRemoved,
  label = 'Fotografia / Imagem do Item',
  allowCamera = true,
}: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Validate File Format and Size
  const validateFile = (file: File): string | null => {
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      return 'Formato não suportado. Utilize apenas JPG, PNG ou WEBP.';
    }

    const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
    if (file.size > MAX_SIZE_BYTES) {
      return `O ficheiro excede o limite máximo permitido de 5 MB (Tamanho atual: ${(file.size / (1024 * 1024)).toFixed(1)} MB).`;
    }

    return null;
  };

  const handleProcessAndUpload = async (file: File) => {
    setError(null);

    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!companyId) {
      setError('ID da Empresa (companyId) não definido. Não é possível fazer upload.');
      return;
    }

    try {
      setUploading(true);

      // 1. Compress image
      const compressedBlob = await compressImage(file);

      // 2. Generate target storage path following exact rule specs:
      // stock/{companyId}/{itemId}/{timestamp}.jpg or patrimony/{companyId}/{patrimonyId}/{timestamp}.jpg
      const cleanEntityId = entityId || `temp_${Date.now()}`;
      const timestamp = Date.now();
      const storagePath = `${moduleType}/${companyId}/${cleanEntityId}/${timestamp}.jpg`;

      const storageRef = ref(storage, storagePath);

      // 3. Upload bytes
      await uploadBytes(storageRef, compressedBlob, {
        contentType: 'image/jpeg',
      });

      // 4. Get Download URL
      const downloadUrl = await getDownloadURL(storageRef);

      // 5. If replacing an existing image, delete the old file AFTER new upload succeeds
      const oldPath = currentImagePath;

      // 6. Notify parent component
      onImageUploaded(downloadUrl, storagePath);

      // 7. Clean up old image if present
      if (oldPath && oldPath !== storagePath) {
        try {
          const oldRef = ref(storage, oldPath);
          await deleteObject(oldRef);
        } catch (delErr) {
          console.warn('[ImageUploader] Aviso ao eliminar imagem antiga:', delErr);
        }
      }
    } catch (err: any) {
      console.error('[ImageUploader] Erro no upload:', err);
      if (err?.code === 'storage/unauthorized') {
        setError('Sem permissão para carregar imagens neste módulo ou tenant.');
      } else {
        setError(`Falha ao carregar a imagem: ${err.message || 'Erro de rede ou ligação'}`);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessAndUpload(file);
    }
  };

  const handleRemoveImage = async () => {
    if (disabled) return;
    if (!window.confirm('Tem a certeza que deseja remover esta fotografia?')) {
      return;
    }

    setError(null);
    const oldPath = currentImagePath;

    try {
      setUploading(true);
      if (oldPath) {
        try {
          const oldRef = ref(storage, oldPath);
          await deleteObject(oldRef);
        } catch (delErr) {
          console.warn('[ImageUploader] Aviso ao eliminar ficheiro do storage:', delErr);
        }
      }
      onImageRemoved();
    } catch (err: any) {
      console.error('[ImageUploader] Erro ao remover imagem:', err);
      setError('Erro ao remover imagem. Tente novamente.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
      </label>

      {/* Main Container */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3 bg-slate-50 dark:bg-slate-800/50">
        {currentImageUrl ? (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            {/* Image Preview Thumbnail */}
            <div className="relative group w-32 h-32 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-600 bg-black/5 flex-shrink-0">
              <img
                src={currentImageUrl}
                alt="Preview"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={() => setPreviewZoom(currentImageUrl)}
                className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                title="Ampliar imagem"
              >
                <Eye className="w-5 h-5" />
              </button>
            </div>

            {/* Actions Panel */}
            <div className="flex-1 space-y-2 text-center sm:text-left">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fotografia associada com sucesso. Pode ampliar, substituir ou remover.
              </p>

              {!disabled && (
                <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-100 dark:hover:bg-slate-600 transition disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Substituir
                  </button>

                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    disabled={uploading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-6-00 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-md hover:bg-rose-100 dark:hover:bg-rose-900/50 transition disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    Remover
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Empty / Upload State */
          <div className="text-center py-4 px-2">
            {uploading ? (
              <div className="flex flex-col items-center justify-center py-2 space-y-2">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  A comprimir e carregar imagem...
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <ImageIcon className="w-6 h-6" />
                </div>

                <div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                    {disabled ? 'Nenhuma imagem associada.' : 'Adicione uma imagem para identificação visual'}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                    Formatos aceites: JPG, PNG, WEBP (Máx. 5 MB)
                  </p>
                </div>

                {!disabled && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-sm transition"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Escolher Ficheiro
                    </button>

                    {allowCamera && (
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-md shadow-sm transition"
                      >
                        <Camera className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
                        Usar Câmara
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Hidden File Inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/jpg"
          onChange={handleFileChange}
          className="hidden"
          disabled={disabled || uploading}
        />

        {allowCamera && (
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
            disabled={disabled || uploading}
          />
        )}
      </div>

      {/* Error Message Alert */}
      {error && (
        <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-md p-2.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Lightbox Preview Modal */}
      {previewZoom && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewZoom(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh] bg-transparent rounded-lg overflow-hidden">
            <img
              src={previewZoom}
              alt="Ampliada"
              className="max-w-full max-h-[85vh] object-contain mx-auto rounded-lg"
              referrerPolicy="no-referrer"
            />
            <p className="text-center text-xs text-slate-300 mt-2">
              Clique em qualquer ponto para fechar
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
