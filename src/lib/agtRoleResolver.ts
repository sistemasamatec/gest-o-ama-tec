/**
 * Função PURA para determinação de papel de utilizador no subsistema fiscal AGT.
 * 
 * Regras Estritas de Segurança:
 * 1. Custom Claims no token JWT (role).
 * 2. Campo 'role' no documento da coleção users (Firestore).
 * 3. O campo 'profile' NUNCA é considerado para autorização fiscal.
 * 4. Master Emails definidos em ambiente só concedem 'admin' se email_verified === true.
 */
export function resolveAgtRole(
  decodedToken: { email?: string; email_verified?: boolean; role?: string; claims?: { role?: string } } | null | undefined,
  userData: { role?: string; profile?: string; [key: string]: any } | null | undefined,
  masterEmails: string[] = [],
  allowedRoles: string[] = ["admin", "gerente", "financeiro"]
): string | null {
  if (!decodedToken) return null;

  const normalizedAllowed = allowedRoles.map((r) => r.toLowerCase().trim());
  const normalizedMaster = masterEmails.map((e) => e.trim().toLowerCase()).filter(Boolean);

  // 1. Custom claims no token
  const tokenRole = (decodedToken.role || decodedToken.claims?.role || "").toLowerCase().trim();
  if (tokenRole && normalizedAllowed.includes(tokenRole)) {
    return tokenRole;
  }

  // 2. Campo 'role' na coleção users (Firestore) - 'profile' NUNCA conta
  if (userData && typeof userData.role === "string") {
    const docRole = userData.role.trim().toLowerCase();
    if (normalizedAllowed.includes(docRole)) {
      return docRole;
    }
  }

  // 3. Master emails - só conta com email_verified === true
  const userEmail = (decodedToken.email || "").trim().toLowerCase();
  if (userEmail && normalizedMaster.includes(userEmail) && decodedToken.email_verified === true) {
    if (normalizedAllowed.includes("admin")) {
      return "admin";
    }
  }

  return null;
}
