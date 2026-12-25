import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { auth, db } from "../firebase";
import {
  onAuthStateChanged,
  User as FirebaseUser,
  signOut,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
} from "firebase/auth";
import { doc, onSnapshot, serverTimestamp, disableNetwork, enableNetwork, collection, query, where, getDocs } from "firebase/firestore";
import { syncSetDoc as setDoc } from "../lib/syncOperations";
import { AppUser, CompanyInfo } from "../types";
import { OFFICIAL_COMPANY_INFO, mergeWithOfficialCompanyInfo } from "../config/company";

import { handleFirestoreError, OperationType } from "../firebaseUtils";
import { normalizeRole } from "../utils/rbac";

const MASTER_ADMIN_EMAIL = "josuefranciscojaime@gmail.com";
const MASTER_GERENTE_EMAIL = "amatec.electronica@gmail.com";

const getMasterRoleForEmail = (email?: string | null): AppUser["role"] | undefined => {
  const normalizedEmail = (email || "").trim().toLowerCase();
  if (normalizedEmail === MASTER_ADMIN_EMAIL) return "admin";
  if (normalizedEmail === MASTER_GERENTE_EMAIL) return "gerente";
  return undefined;
};

const getDefaultNameForEmail = (
  email?: string | null,
  displayName?: string | null,
  role?: AppUser["role"],
): string => {
  if (displayName && displayName.trim()) return displayName.trim();
  if (role === "admin") return "Josué Francisco Jaime";
  if (role === "gerente") return "Ama Tec";
  if (email && email.includes("@")) return email.split("@")[0];
  return "Utilizador Técnico";
};

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const googleSignIn = async (useRedirect = false): Promise<{ user: FirebaseUser; accessToken: string } | null> => {
  if (isSigningIn) {
    console.warn("Sign in already in progress.");
    return null;
  }
  try {
    isSigningIn = true;
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/calendar.events');
    provider.setCustomParameters({ 
      prompt: 'consent select_account',
      access_type: 'offline'
    });

    const inIframe = typeof window !== 'undefined' && window.self !== window.top;

    if (useRedirect && !inIframe) {
      await signInWithRedirect(auth, provider);
      return null;
    }

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        console.warn("Failed to get access token from Firebase Auth");
      } else {
        cachedAccessToken = credential.accessToken;
      }
      return { user: result.user, accessToken: cachedAccessToken || "" };
    } catch (popupError: any) {
      const msg = popupError?.message || "";
      const code = popupError?.code || "";
      const isAssertion = msg.includes("Pending promise was never set") || msg.includes("INTERNAL ASSERTION FAILED");
      const isBenign =
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        code === "auth/popup-blocked" ||
        isAssertion;

      if (!isBenign) {
        console.warn("Popup sign-in error encountered:", code || msg);
      }

      if (isAssertion) {
        const customErr = new Error("Janela de autenticação fechada ou cancelada.");
        (customErr as any).code = "auth/popup-closed-by-user";
        throw customErr;
      }

      if (code === "auth/popup-blocked") {
        console.warn("Google sign-in popup was blocked by the browser.");
        const blockedErr = new Error("A janela de autenticação foi bloqueada pelo navegador. Permita pop-ups para este site ou utilize o acesso por E-mail.");
        (blockedErr as any).code = "auth/popup-blocked";
        throw blockedErr;
      }

      throw popupError;
    }
  } catch (error: any) {
    const msg = error?.message || "";
    const code = error?.code || "";
    if (
        code !== "auth/popup-closed-by-user" && 
        code !== "auth/cancelled-popup-request" &&
        code !== "auth/popup-blocked" &&
        code !== "auth/network-request-failed" &&
        !msg.includes("Pending promise was never set") &&
        !msg.includes("INTERNAL ASSERTION FAILED")
    ) {
      console.error('Sign in error:', error);
    }
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

interface AuthContextType {
  user: FirebaseUser | null;
  currentUserData: AppUser | null;
  companyInfo: CompanyInfo | null;
  authLoading: boolean;
  isClientPortalSession: boolean;
  authError: string | null;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  currentUserData: null,
  companyInfo: null,
  authLoading: true,
  isClientPortalSession: false,
  authError: null,
  clearAuthError: () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [currentUserData, setCurrentUserData] = useState<AppUser | null>(null);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isClientPortalSession, setIsClientPortalSession] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [error, setError] = useState<any>(null);

  const clearAuthError = () => {
    setAuthError(null);
  };

  if (error) throw error;

  useEffect(() => {
    if (localStorage.getItem("quotaExceededMode") === "true") {
      console.warn("Initializing AuthContext in offline-only mode due to previous quota exceeded detection.");
      disableNetwork(db).catch((e) => console.error("Error disabling network in AuthContext on load", e));
    }
  }, []);

  useEffect(() => {
    // Limpar parâmetros residuais de redirect com falha na URL
    if (typeof window !== "undefined") {
      try {
        if (
          window.location.search.includes("apiKey=") ||
          window.location.hash.includes("access_token=") ||
          window.location.search.includes("authType=")
        ) {
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        }
      } catch (_) {}
    }

    getRedirectResult(auth)
      .then((result) => {
        if (result) {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.accessToken) {
            cachedAccessToken = credential.accessToken;
          }
        }
      })
      .catch((error) => {
        const msg = String(error?.message || "");
        const code = String(error?.code || "");
        const msgLower = msg.toLowerCase();

        // Limpar chaves corrompidas do sessionStorage se o redirect tiver sido interrompido
        try {
          if (typeof window !== "undefined" && window.sessionStorage) {
            Object.keys(window.sessionStorage).forEach((key) => {
              if (
                key.includes("firebase:authUser") ||
                key.includes("firebase:redirect") ||
                key.includes("firebase:appName")
              ) {
                window.sessionStorage.removeItem(key);
              }
            });
          }
        } catch (_) {}

        // Erros de ambiente com armazenamento particionado (iFrames, Safari ITP, CHIPS) NUNCA bloqueiam a aplicação
        const isBenignOrPartitioned =
          code === "auth/missing-initial-state" ||
          code === "auth/web-storage-unsupported" ||
          code === "auth/popup-closed-by-user" ||
          code === "auth/cancelled-popup-request" ||
          code === "auth/network-request-failed" ||
          msgLower.includes("missing initial state") ||
          msgLower.includes("missing-initial-state") ||
          msgLower.includes("storage-partitioned") ||
          msgLower.includes("sessionstorage") ||
          msgLower.includes("pending promise was never set") ||
          msgLower.includes("internal assertion failed");

        if (isBenignOrPartitioned) {
          console.warn("Tratado benignamente aviso de redirect/armazenamento particionado:", code || msg);
          return;
        }

        setAuthError("Erro de acesso pelo redirecionamento: " + msg);
        console.error("Redirect signin error", error);
      });

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        cachedAccessToken = null; // Clear cached token on signout
        if (typeof window !== "undefined") {
          localStorage.removeItem("google_access_token");
        }
        setCurrentUserData(null);
        setCompanyInfo(null);
        setIsClientPortalSession(false);
        setAuthLoading(false);
      } else {
        setAuthError(null);
        firebaseUser.getIdTokenResult().then((tokenRes) => {
          const claims = tokenRes?.claims || {};
          const isPortalOrPartner =
            claims.isClientPortal === true ||
            claims.role === "client" ||
            claims.role === "partner";
          setIsClientPortalSession(claims.isClientPortal === true || claims.role === "client");
          if (isPortalOrPartner) {
            setCurrentUserData(null);
            setAuthLoading(false);
          }
        }).catch(() => {});
        // Immediate cache hydration for zero-latency boot while Firestore snapshots sync live
        if (typeof window !== "undefined") {
          try {
            const cachedUserStr = localStorage.getItem(`cached_user_${firebaseUser.uid}`);
            if (cachedUserStr) {
              const parsed = JSON.parse(cachedUserStr);
              if (parsed && parsed.status !== "inactive") {
                const masterRole = getMasterRoleForEmail(firebaseUser.email || parsed.email);
                const parsedRole = normalizeRole(parsed.role || parsed.perfil || parsed.funcao || parsed.profile);
                setCurrentUserData({
                  ...parsed,
                  role: masterRole || parsedRole || (parsed.status === "active" ? "tecnico" : "pending"),
                  companyId: parsed.companyId || "amatec",
                  ...(masterRole === "admin" ? { isSuperAdmin: true } : {}),
                } as AppUser);
                setAuthLoading(false);
              }
            }
            const cachedComp = localStorage.getItem("cached_company_info");
            if (cachedComp) {
              setCompanyInfo(mergeWithOfficialCompanyInfo(JSON.parse(cachedComp)));
            }
          } catch (_) {}
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    let unsubUser: (() => void) | null = null;
    let unsubEmpresa: (() => void) | null = null;
    let cancelled = false;

    const findExistingUserByEmail = async (email: string): Promise<Record<string, any> | null> => {
      const candidates = Array.from(new Set([email, email.trim().toLowerCase()].filter(Boolean)));
      for (const candidate of candidates) {
        try {
          const q = query(collection(db, "users"), where("email", "==", candidate));
          const snap = await getDocs(q);
          const matched = snap.docs.find((d) => {
            const data = d.data() || {};
            return normalizeRole(data.role || data.perfil || data.funcao || data.profile) !== undefined;
          }) || snap.docs[0];
          if (matched) {
            return matched.data() || null;
          }
        } catch (queryErr) {
          console.warn("Could not query existing user by email:", queryErr);
        }
      }
      return null;
    };

    const startUserListeners = async () => {
      try {
        const tokenRes = await user.getIdTokenResult();
        if (cancelled) return;
        const claims = tokenRes?.claims || {};
        const isPortalClientClaim = claims.isClientPortal === true || claims.role === "client";
        const isPartnerClaim = claims.role === "partner";
        setIsClientPortalSession(isPortalClientClaim);
        if (isPortalClientClaim || isPartnerClaim) {
          setCurrentUserData(null);
          setAuthLoading(false);
          return;
        }
      } catch (_) {}

      if (cancelled) return;

      unsubUser = onSnapshot(
        doc(db, "users", user.uid),
        (docSnapshot) => {
        try {
          if (docSnapshot.exists()) {
            const rawData = docSnapshot.data() || {};
            const emailToCheck = user.email || rawData.email || "";
            const masterRole = getMasterRoleForEmail(emailToCheck);
            const rawParsedRole = normalizeRole(rawData.role || rawData.perfil || rawData.funcao || rawData.profile);
            // Contas legadas criadas antes do fluxo pending não têm campo role mas têm status "active".
            // Contas novas ou explicitamente pendentes (role/status === "pending") permanecem bloqueadas.
            const isLegacyActiveWithoutRole =
              !rawParsedRole &&
              rawData.status === "active";
            const initialEffectiveRole: AppUser["role"] =
              masterRole || rawParsedRole || (isLegacyActiveWithoutRole ? "tecnico" : "pending");

            const userData = {
              id: docSnapshot.id,
              uid: rawData.uid || user.uid,
              companyId: rawData.companyId || "amatec",
              ...rawData,
              email: rawData.email || user.email || "",
              name: rawData.name || getDefaultNameForEmail(emailToCheck, user.displayName, initialEffectiveRole),
              role: initialEffectiveRole,
              ...(masterRole === "admin" ? { isSuperAdmin: true } : {}),
            } as AppUser;

            if (userData.status === "inactive") {
              setAuthError(
                "A sua conta está desativada. Contacte o administrador.",
              );
              signOut(auth).catch((err) =>
                console.error("Error signing out:", err),
              );
              console.error(
                "A sua conta está desativada. Contacte o administrador.",
              );
              return;
            }

            // Sincronizar o documento Firestore para contas master caso esteja desatualizado
            if (
              masterRole &&
              (rawData.role !== masterRole ||
                !rawData.companyId ||
                (masterRole === "admin" && rawData.isSuperAdmin !== true))
            ) {
              setDoc(
                doc(db, "users", user.uid),
                {
                  uid: user.uid,
                  email: user.email || rawData.email || "",
                  name: userData.name,
                  role: masterRole,
                  companyId: rawData.companyId || "amatec",
                  status: rawData.status || "active",
                  ...(masterRole === "admin" ? { isSuperAdmin: true } : {}),
                  updatedAt: serverTimestamp(),
                },
                { merge: true },
              ).catch(() => {});
            }

            // Se o documento existir mas não tiver role (criado por regra self-create), tentar resolver por e-mail
            if (!masterRole && !rawParsedRole && rawData.status !== "pending" && emailToCheck) {
              findExistingUserByEmail(emailToCheck).then((existingData) => {
                if (cancelled || !existingData) return;
                const matchedRole = normalizeRole(existingData.role || existingData.perfil || existingData.funcao || existingData.profile);
                if (matchedRole && matchedRole !== "pending" && matchedRole !== userData.role) {
                  const enrichedUser: AppUser = {
                    ...userData,
                    role: matchedRole,
                    status: rawData.status === "inactive" ? "inactive" : "active",
                    name: rawData.name || existingData.name || userData.name,
                    companyId: rawData.companyId || existingData.companyId || "amatec",
                  };
                  localStorage.setItem(`cached_user_${user.uid}`, JSON.stringify(enrichedUser));
                  setCurrentUserData(enrichedUser);
                }
              });
            }

            localStorage.setItem(`cached_user_${user.uid}`, JSON.stringify(userData));
            setCurrentUserData(userData);
            setAuthLoading(false);

            // Get the single AMA TEC company data from 'companies/amatec' or create it if not exists
            if (unsubEmpresa) unsubEmpresa();
            unsubEmpresa = onSnapshot(
              doc(db, "companies", "amatec"),
              (empresaSnapshot) => {
                if (empresaSnapshot.exists()) {
                  const empresaData = empresaSnapshot.data() || {};
                  const compObj: CompanyInfo = {
                    companyId: "amatec",
                    name: empresaData.name || "Ama Tec Prestação de Serviço e Comércio Geral (SU)",
                    nif: empresaData.nif || "5001399837",
                    address: empresaData.address || "Kilamba Kiaxe, Golf 2, Luanda, Angola",
                    logo: empresaData.logo || empresaData.logoUrl || "/icon-512.png",
                    logoUrl: empresaData.logoUrl || empresaData.logo || "/icon-512.png",
                    phone: empresaData.phone || "930372597",
                    phoneSecondary: empresaData.phoneSecondary || "951158866",
                    email: empresaData.email || "amatec.electronica@gmail.com",
                    bank: empresaData.bank || empresaData.bankName || "BAI",
                    bankName: empresaData.bankName || empresaData.bank || "BAI",
                    accountNumber: empresaData.accountNumber || "0040 0000 41151227101 38",
                    iban: empresaData.iban || "AO0040000041151227101 38",
                    allowNegotiation: empresaData.allowNegotiation !== undefined ? empresaData.allowNegotiation : true,
                    taxRegime: empresaData.taxRegime || "exclusao",
                    taxProvisionPercentage: empresaData.taxProvisionPercentage || 0,
                    expenseApprovalThreshold: empresaData.expenseApprovalThreshold || 0,
                    targetExpensePercentage: empresaData.targetExpensePercentage || 0,
                    ...empresaData,
                  };
                  const mergedComp = mergeWithOfficialCompanyInfo(compObj);
                  localStorage.setItem("cached_company_info", JSON.stringify(mergedComp));
                  setCompanyInfo(mergedComp);
                } else {
                  // Automatically make default AMA TEC doc if not exists
                  const defaultAmaTecCompany = {
                    companyId: "amatec",
                    name: OFFICIAL_COMPANY_INFO.name,
                    brandName: OFFICIAL_COMPANY_INFO.brandName,
                    nif: OFFICIAL_COMPANY_INFO.nif,
                    address: OFFICIAL_COMPANY_INFO.address,
                    logo: "/amatec-logo.png",
                    logoUrl: "/amatec-logo.png",
                    phone: OFFICIAL_COMPANY_INFO.phone,
                    phoneSecondary: OFFICIAL_COMPANY_INFO.phoneSecondary,
                    email: OFFICIAL_COMPANY_INFO.email,
                    website: OFFICIAL_COMPANY_INFO.website,
                    bank: "BAI",
                    bankName: "BAI",
                    accountNumber: "0040 0000 41151227101 38",
                    iban: "AO0040000041151227101 38",
                    allowNegotiation: true,
                    taxRegime: "exclusao",
                    taxProvisionPercentage: 0,
                    expenseApprovalThreshold: 0,
                    targetExpensePercentage: 0,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  };
                  setDoc(doc(db, "companies", "amatec"), defaultAmaTecCompany, { merge: true }).catch((e) =>
                    console.error("Could not create default company", e),
                  );
                }
                setAuthLoading(false);
              },
              (error) => {
                try {
                  handleFirestoreError(
                    error,
                    OperationType.GET,
                    `companies/amatec`,
                  );
                } catch (e: any) {
                  console.error("AuthContext Firestore Error:", e.message || e);
                }
                const errMsg = error?.message || String(error || "");
                if (
                  errMsg.includes("Quota limit exceeded") ||
                  errMsg.includes("Quota exceeded") ||
                  errMsg.includes("quota-exceeded") ||
                  errMsg.includes("RESOURCE_EXHAUSTED") ||
                  (error as any)?.code === "resource-exhausted"
                ) {
                  console.warn("AuthContext detected quota limit. Enabling offline-only cache.");
                  localStorage.setItem("quotaExceededMode", "true");
                  disableNetwork(db).catch((e) => console.error("Error disabling network in company load", e));
                }
                const cachedComp = localStorage.getItem("cached_company_info");
                if (cachedComp) {
                  try {
                    setCompanyInfo(mergeWithOfficialCompanyInfo(JSON.parse(cachedComp)));
                  } catch (e) {
                    setCompanyInfo(OFFICIAL_COMPANY_INFO);
                  }
                } else {
                  setCompanyInfo(OFFICIAL_COMPANY_INFO);
                }
                setAuthLoading(false);
              },
            );
          } else if (typeof window !== "undefined" && window.location.pathname.startsWith("/invite/")) {
            // Do NOT sign out or show error, we are in the middle of creating the user doc!
            console.log("User doc does not exist yet, but user is on invite page. Skipping auto-signout.");
            setAuthLoading(false);
          } else {
            // Auto-create doc for user or initialize profile from email/master lookup before setting state
            (async () => {
              const masterRole = getMasterRoleForEmail(user.email);
              let userRole: AppUser["role"] = masterRole || "pending";
              let userName = getDefaultNameForEmail(user.email, user.displayName, userRole);
              let resolvedCompanyId = "amatec";

              if (!masterRole && user.email) {
                const existingData = await findExistingUserByEmail(user.email);
                if (cancelled) return;
                if (existingData) {
                  const matchedRole = normalizeRole(existingData.role || existingData.perfil || existingData.funcao || existingData.profile);
                  if (matchedRole && matchedRole !== "pending") userRole = matchedRole;
                  if (existingData.name) userName = existingData.name;
                  if (existingData.companyId) resolvedCompanyId = existingData.companyId;
                }
              }

              if (cancelled) return;

              const localUser: AppUser = {
                id: user.uid,
                uid: user.uid,
                name: userName,
                email: user.email || "",
                role: userRole,
                companyId: resolvedCompanyId,
                status: masterRole || userRole !== "pending" ? "active" : "pending",
                ...(masterRole === "admin" ? { isSuperAdmin: true } : {}),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };

              localStorage.setItem(`cached_user_${user.uid}`, JSON.stringify(localUser));
              setCurrentUserData(localUser);

              const defaultCompany: CompanyInfo = {
                companyId: "amatec",
                name: "Ama Tec Prestação de Serviço e Comércio Geral (SU)",
                nif: "5001399837",
                address: "Kilamba Kiaxe, Golf 2, Luanda, Angola",
                logo: "/icon-512.png",
                logoUrl: "/icon-512.png",
                phone: "930372597",
                phoneSecondary: "951158866",
                email: "amatec.electronica@gmail.com",
                bank: "BAI",
                bankName: "BAI",
                accountNumber: "0040 0000 41151227101 38",
                iban: "AO0040000041151227101 38",
                allowNegotiation: true,
                taxRegime: "exclusao",
                taxProvisionPercentage: 0,
                expenseApprovalThreshold: 0,
                targetExpensePercentage: 0,
              };
              setCompanyInfo((prev) => prev || defaultCompany);
              setAuthError(null);
              setAuthLoading(false);

              try {
                // Contas master (isManagement() == true nas regras) podem escrever role/companyId/isSuperAdmin;
                // restantes utilizadores criam o próprio documento sem campos restritos conforme firestore.rules:83.
                const userDocPayload: Record<string, any> = masterRole
                  ? {
                      uid: user.uid,
                      name: userName,
                      email: user.email || "",
                      role: userRole,
                      companyId: resolvedCompanyId,
                      status: "active",
                      ...(masterRole === "admin" ? { isSuperAdmin: true } : {}),
                      createdAt: serverTimestamp(),
                      updatedAt: serverTimestamp(),
                    }
                  : {
                      uid: user.uid,
                      name: userName,
                      email: user.email || "",
                      role: "pending",
                      companyId: resolvedCompanyId || "amatec",
                      status: "pending",
                      createdAt: serverTimestamp(),
                      updatedAt: serverTimestamp(),
                    };

                await setDoc(doc(db, "users", user.uid), userDocPayload, { merge: true });

                // Also ensure company doc exists with full default metadata
                try {
                  await setDoc(doc(db, "companies", "amatec"), {
                    companyId: "amatec",
                    name: "Ama Tec Prestação de Serviço e Comércio Geral (SU)",
                    nif: "5001399837",
                    address: "Kilamba Kiaxe, Golf 2, Luanda, Angola",
                    logo: "/icon-512.png",
                    logoUrl: "/icon-512.png",
                    phone: "930372597",
                    phoneSecondary: "951158866",
                    email: "amatec.electronica@gmail.com",
                    bank: "BAI",
                    bankName: "BAI",
                    accountNumber: "0040 0000 41151227101 38",
                    iban: "AO0040000041151227101 38",
                    allowNegotiation: true,
                    taxRegime: "exclusao",
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  }, { merge: true });
                } catch (cErr) {
                  console.warn("Could not ensure amatec company doc:", cErr);
                }
              } catch (createErr) {
                console.warn("Notice during auto-creating user document (operating in local session mode):", createErr);
              }
            })();
          }
        } catch (err) {
          console.error("Error in user snapshot callback:", err);
          setAuthLoading(false);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        } catch (e: any) {
          console.error("AuthContext Users Error:", e.message || e);
        }
        const errMsg = error?.message || String(error || "");
        if (
          errMsg.includes("Quota limit exceeded") ||
          errMsg.includes("Quota exceeded") ||
          errMsg.includes("quota-exceeded") ||
          errMsg.includes("RESOURCE_EXHAUSTED") ||
          (error as any)?.code === "resource-exhausted"
        ) {
          console.warn("AuthContext detected user quota limit. Enabling offline-only cache.");
          localStorage.setItem("quotaExceededMode", "true");
          disableNetwork(db).catch((e) => console.error("Error disabling network in user load", e));
        }

        // Recover user data from cache or build fallback user profile
        const masterRole = getMasterRoleForEmail(user.email);
        const cachedUserStr = localStorage.getItem(`cached_user_${user.uid}`);
        let restoredUser: AppUser | null = null;
        if (cachedUserStr) {
          try {
            const parsed = JSON.parse(cachedUserStr);
            const cachedRole = normalizeRole(parsed?.role || parsed?.perfil || parsed?.funcao || parsed?.profile);
            restoredUser = {
              ...parsed,
              role: masterRole || cachedRole || (parsed?.status === "active" ? "tecnico" : "pending"),
              companyId: parsed?.companyId || "amatec",
              ...(masterRole === "admin" ? { isSuperAdmin: true } : {}),
            } as AppUser;
          } catch (e) {
            console.warn("Error parsing cached user data:", e);
          }
        }

        if (!restoredUser) {
          const fallbackRole: AppUser["role"] = masterRole || "tecnico";
          restoredUser = {
            id: user.uid,
            uid: user.uid,
            name: getDefaultNameForEmail(user.email, user.displayName, fallbackRole),
            email: user.email || "",
            role: fallbackRole,
            companyId: "amatec",
            status: "active",
            ...(masterRole === "admin" ? { isSuperAdmin: true } : {}),
            createdAt: new Date().toISOString(),
          } as AppUser;
        }

        setCurrentUserData(restoredUser);
        setAuthLoading(false);
      });
    };

    startUserListeners();

    return () => {
      cancelled = true;
      if (unsubUser) unsubUser();
      if (unsubEmpresa) unsubEmpresa();
    };
  }, [user?.uid]);

  return (
    <AuthContext.Provider
      value={{ user, currentUserData, companyInfo, authLoading, isClientPortalSession, authError, clearAuthError }}
    >
      {children}
    </AuthContext.Provider>
  );
};
