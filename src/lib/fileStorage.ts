/**
 * Envio de ficheiros: o telemóvel envia ao servidor (/api/files), que valida o login e o papel
 * e guarda no Supabase Storage privado. Devolve um link de leitura.
 * Formulário público do portal (pasta client_requests/) funciona sem login.
 */
import { auth } from "../firebase";

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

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

/** Remove acentos e caracteres que o servidor não aceita em caminhos (ex.: "é", "ç", vírgulas). */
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

const toBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new FileUploadError("Não foi possível ler o ficheiro."));
    r.onload = () => {
      const s = String(r.result || "");
      resolve(s.slice(s.indexOf(",") + 1));
    };
    r.readAsDataURL(blob);
  });

const authHeaders = async (): Promise<Record<string, string>> => {
  try {
    const token = await auth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
};

/** Envia um ficheiro (ou texto, ex.: backup JSON) e devolve o link para o ver. */
export async function uploadFile(
  path: string,
  data: Blob | File | string,
  contentType?: string,
): Promise<string> {
  const blob =
    typeof data === "string" ? new Blob([data], { type: contentType || "application/json" }) : data;
  const type = contentType || blob.type || "application/octet-stream";
  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new FileUploadError(
      `Ficheiro demasiado grande (${(blob.size / 1024 / 1024).toFixed(1)} MB). Máximo: ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`,
      413,
      "file_too_large",
    );
  }
  const res = await fetch("/api/files/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ path: sanitizeStoragePath(path), contentType: type, dataBase64: await toBase64(blob) }),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json?.url) {
    throw new FileUploadError(json?.error || "Falha no envio do ficheiro.", res.status, json?.code);
  }
  return json.url as string;
}

/** Elimina um ficheiro (melhor esforço: nunca rebenta o fluxo do utilizador). */
export async function deleteFile(path: string): Promise<void> {
  if (!path) return;
  try {
    await fetch("/api/files", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ path: sanitizeStoragePath(path) }),
    });
  } catch (e) {
    console.warn("[fileStorage] não foi possível eliminar:", path, e);
  }
}
