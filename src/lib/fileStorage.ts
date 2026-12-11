/**
 * Envio de ficheiros com Supabase Storage privado como canal principal (/api/files),
 * mantendo Firebase Storage como alternativa e fallback seguro em JPEG compacto para
 * imagens no Firestore quando nenhum armazenamento externo estiver ativo.
 */
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, storage } from "../firebase";

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const FIREBASE_UPLOAD_TIMEOUT_MS = 8_000;
const INLINE_IMAGE_MAX_BYTES = 180 * 1024;

export class FileUploadError extends Error {
  status?: number;
  code?: string;
  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = "FileUploadError";
    this.status = status;
    this.code = code;
  }
}

/** Remove acentos e caracteres que o servidor/storage não aceita em caminhos (ex.: "é", "ç", vírgulas). */
export const sanitizeStoragePath = (path: string): string =>
  path
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9/_\-. ()]/g, "_")
    .replace(/\/{2,}/g, "/")
    .replace(/\.{2,}/g, ".")
    .replace(/(^|\/)\.(?=\/)/g, "$1")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/+/, "");

const COMPRESSIBLE = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

/** Reduz fotos grandes (ex.: câmara do telemóvel) para JPEG até `maxSide` px. Se falhar, devolve o original. */
async function compressImage(
  blob: Blob,
  maxSide = 1600,
  quality = 0.8,
  forceCompress = false,
): Promise<Blob> {
  try {
    const isImage = blob.type.startsWith("image/");
    if (!isImage || typeof document === "undefined") return blob;
    if (!forceCompress && (!COMPRESSIBLE.includes(blob.type.toLowerCase()) || blob.size <= 700 * 1024)) {
      return blob;
    }

    let width = 0;
    let height = 0;
    let drawSource: CanvasImageSource;

    if (typeof createImageBitmap === "function") {
      const bmp = await createImageBitmap(blob);
      width = bmp.width;
      height = bmp.height;
      drawSource = bmp;
    } else {
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const el = new Image();
        const url = URL.createObjectURL(blob);
        el.onload = () => {
          URL.revokeObjectURL(url);
          res(el);
        };
        el.onerror = () => {
          URL.revokeObjectURL(url);
          rej(new Error("decode_failed"));
        };
        el.src = url;
      });
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      drawSource = img;
    }

    if (!width || !height) return blob;
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(drawSource, 0, 0, w, h);
    const out: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (!out) return blob;
    return forceCompress || out.size < blob.size ? out : blob;
  } catch {
    return blob;
  }
}

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new FileUploadError("Não foi possível ler o ficheiro."));
    r.onload = () => resolve(String(r.result || ""));
    r.readAsDataURL(blob);
  });

const toBase64 = async (blob: Blob): Promise<string> => {
  const s = await blobToDataUrl(blob);
  const idx = s.indexOf(",");
  return idx >= 0 ? s.slice(idx + 1) : s;
};

const authHeaders = async (): Promise<Record<string, string>> => {
  try {
    const token = await auth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
};

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new FileUploadError(`${label} excedeu o tempo limite.`, 504, "upload_timeout"));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function uploadViaSupabaseServerApi(
  cleanPath: string,
  blob: Blob,
  contentType: string,
): Promise<{ url: string; path: string }> {
  const res = await fetch("/api/files/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ path: cleanPath, contentType, dataBase64: await toBase64(blob) }),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json?.url) {
    throw new FileUploadError(
      json?.error || `Falha no envio do ficheiro (HTTP ${res.status}).`,
      res.status,
      json?.code,
    );
  }
  return { url: json.url as string, path: (json.path as string) || cleanPath };
}

async function uploadViaFirebaseStorage(
  cleanPath: string,
  blob: Blob,
  contentType: string,
): Promise<{ url: string; path: string }> {
  const canUseFirebase = Boolean(auth.currentUser) || cleanPath.startsWith("client_requests/");
  if (!canUseFirebase) {
    throw new FileUploadError("Sessão Firebase não iniciada.", 401, "firebase_unauthenticated");
  }
  const storageRef = ref(storage, cleanPath);
  await withTimeout(
    uploadBytes(storageRef, blob, { contentType }),
    FIREBASE_UPLOAD_TIMEOUT_MS,
    "Envio para Firebase Storage",
  );
  const url = await withTimeout(
    getDownloadURL(storageRef),
    FIREBASE_UPLOAD_TIMEOUT_MS,
    "Obtenção do link no Firebase Storage",
  );
  return { url, path: cleanPath };
}

async function buildCompactImageDataUrl(blob: Blob): Promise<string | null> {
  if (!blob.type.startsWith("image/") || typeof document === "undefined") return null;
  const attempts: Array<{ maxSide: number; quality: number }> = [
    { maxSide: 480, quality: 0.72 },
    { maxSide: 320, quality: 0.62 },
    { maxSide: 220, quality: 0.52 },
  ];
  for (const cfg of attempts) {
    const compacted = await compressImage(blob, cfg.maxSide, cfg.quality, true);
    if (compacted.size <= INLINE_IMAGE_MAX_BYTES) {
      const dataUrl = await blobToDataUrl(compacted);
      if (dataUrl.startsWith("data:image/")) {
        return dataUrl;
      }
    }
  }
  return null;
}

/** Envia um ficheiro (Supabase Storage via /api/files primeiro; fallback para Firebase Storage e imagem compacta). */
export async function uploadFileWithPath(
  path: string,
  data: Blob | File | string,
  contentType?: string,
): Promise<{ url: string; path: string }> {
  const original =
    typeof data === "string" ? new Blob([data], { type: contentType || "application/json" }) : data;
  const blob = await compressImage(original);
  const rawType = blob !== original ? blob.type : contentType || original.type || "application/octet-stream";
  const type = rawType === "image/jpg" ? "image/jpeg" : rawType;

  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new FileUploadError(
      `Ficheiro demasiado grande (${(blob.size / 1024 / 1024).toFixed(1)} MB). Máximo: ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`,
      413,
      "file_too_large",
    );
  }

  const cleanPath = sanitizeStoragePath(path);

  // 1. Canal principal: Supabase Storage através do servidor seguro (/api/files/upload)
  let serverErr: any = null;
  try {
    return await uploadViaSupabaseServerApi(cleanPath, blob, type);
  } catch (err: any) {
    serverErr = err;
    // Erros de validação, autenticação ou RBAC explícito devem ser comunicados diretamente ao utilizador
    if (err?.status === 400 || err?.status === 401 || err?.status === 403 || err?.status === 413 || err?.status === 415) {
      throw err;
    }
    console.warn("[fileStorage] Servidor Supabase indisponível, a tentar Firebase Storage:", err?.code || err?.message);
  }

  // 2. Fallback para Firebase Storage direto
  let firebaseErr: any = null;
  try {
    return await uploadViaFirebaseStorage(cleanPath, blob, type);
  } catch (err: any) {
    firebaseErr = err;
    console.warn("[fileStorage] Firebase Storage indisponível:", err?.code || err?.message);
  }

  // 3. Fallback resiliente para imagens (ex.: fotografia de colaborador) diretamente para o Firestore
  if (type.startsWith("image/")) {
    const inlineDataUrl = await buildCompactImageDataUrl(blob);
    if (inlineDataUrl) {
      return { url: inlineDataUrl, path: cleanPath };
    }
  }

  const msg =
    serverErr?.code === "storage_not_configured"
      ? "Supabase Storage não configurado no servidor (verifique SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY)."
      : serverErr?.message || firebaseErr?.message || "Falha no envio do ficheiro.";
  throw new FileUploadError(msg, serverErr?.status || firebaseErr?.status, serverErr?.code || firebaseErr?.code);
}

/** Envia um ficheiro (ou texto, ex.: backup JSON) e devolve o link para o ver. */
export async function uploadFile(
  path: string,
  data: Blob | File | string,
  contentType?: string,
): Promise<string> {
  const { url } = await uploadFileWithPath(path, data, contentType);
  return url;
}

/** Obtém uma URL assinada temporária para abrir ficheiros privados (Supabase primeiro; fallback Firebase). */
export async function getSignedFileUrl(path: string): Promise<string> {
  if (!path) throw new FileUploadError("Caminho do ficheiro em falta.");
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  const cleanPath = sanitizeStoragePath(path);

  const res = await fetch("/api/files/signed-url", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ path: cleanPath }),
  }).catch(() => null);

  if (res) {
    const json: any = await res.json().catch(() => ({}));
    if (res.ok && json?.url) {
      return json.url as string;
    }
    if (res.status === 401 || res.status === 403) {
      throw new FileUploadError(json?.error || "Sem permissão para abrir o ficheiro.", res.status, json?.code);
    }
  }

  if (auth.currentUser) {
    try {
      return await withTimeout(
        getDownloadURL(ref(storage, cleanPath)),
        FIREBASE_UPLOAD_TIMEOUT_MS,
        "Abertura no Firebase Storage",
      );
    } catch {
      // ignore and throw final error below
    }
  }

  throw new FileUploadError("Não foi possível abrir o ficheiro.");
}

/**
 * Extrai o caminho do objeto (ex.: "receipts/a.pdf") de um link guardado do Supabase Storage
 * (…/storage/v1/object/sign|public|authenticated/<bucket>/<caminho>?token=…).
 * Devolve null para qualquer outro tipo de link (Firebase, data:, externo).
 */
export function extractStoragePathFromUrl(url: string): string | null {
  if (!url || typeof url !== "string") return null;
  const m = url.match(/\/storage\/v1\/object\/(?:sign|public|authenticated)\/[^/]+\/([^?#]+)/);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

/**
 * Devolve um link válido para abrir um ficheiro privado já guardado: se for um link do Supabase,
 * pede ao servidor um link novo (1 hora); caso contrário, ou se falhar, devolve o link original.
 */
export async function resolvePrivateFileUrl(storedUrl: string): Promise<string> {
  const path = extractStoragePathFromUrl(storedUrl);
  if (!path) return storedUrl;
  try {
    return await getSignedFileUrl(path);
  } catch {
    return storedUrl;
  }
}

/** Elimina um ficheiro (melhor esforço: nunca rebenta o fluxo do utilizador). */
export async function deleteFile(path: string): Promise<void> {
  if (!path || path.startsWith("data:")) return;
  const cleanPath = sanitizeStoragePath(path);
  try {
    await fetch("/api/files", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ path: cleanPath }),
    }).catch(() => {});
    if (auth.currentUser) {
      await deleteObject(ref(storage, cleanPath)).catch(() => {});
    }
  } catch (e) {
    console.warn("[fileStorage] não foi possível eliminar:", path, e);
  }
}
