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

let isSigningIn = false;
let cachedAccessToken: string | null = typeof window !== "undefined" ? localStorage.getItem("google_access_token") : null;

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
    const isMobileString = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isMobile = /iPhone|iPad|iPod|Android/i.test(isMobileString);

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        console.warn("Failed to get access token from Firebase Auth");
      } else {
        cachedAccessToken = credential.accessToken;
        if (typeof window !== "undefined") {
          localStorage.setItem("google_access_token", credential.accessToken);
        }
      }
      return { user: result.user, accessToken: cachedAccessToken || "" };
    } catch (popupError: any) {
      const msg = popupError?.message || "";
      const code = popupError?.code || "";
      const isAssertion = msg.includes("Pending promise was never set") || msg.includes("INTERNAL ASSERTION FAILED");
      const isBenign = code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" || isAssertion;

      if (!isBenign) {
        console.warn("Popup sign-in error encountered:", code || msg);
      }

      if (isAssertion) {
        const customErr = new Error("Janela de autenticação fechada ou cancelada.");
        (customErr as any).code = "auth/popup-closed-by-user";
        throw customErr;
      }

      if (code === "auth/popup-blocked") {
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
  if (typeof window !== "undefined") {
    cachedAccessToken = localStorage.getItem("google_access_token");
  }
  return cachedAccessToken;
};

interface AuthContextType {
  user: FirebaseUser | null;
  currentUserData: AppUser | null;
  companyInfo: CompanyInfo | null;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  currentUserData: null,
  companyInfo: null,
  authLoading: true,
  authError: null,
  clearAuthError: () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [currentUserData, setCurrentUserData] = useState<AppUser | null>(null);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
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
            if (typeof window !== "undefined") {
              localStorage.setItem("google_access_token", credential.accessToken);
            }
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
        setAuthLoading(false);
      } else {
        setAuthError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    let unsubEmpresa: (() => void) | null = null;

    const unsubUser = onSnapshot(
      doc(db, "users", user.uid),
      (docSnapshot) => {
        try {
          if (docSnapshot.exists()) {
            const rawData = docSnapshot.data() || {};
            const userData = {
              id: docSnapshot.id,
              companyId: rawData.companyId || "amatec",
              ...rawData,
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

            localStorage.setItem(`cached_user_${user.uid}`, JSON.stringify(userData));
            setCurrentUserData(userData);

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
            // Auto-create doc for technical/field user or initialize fallback profile immediately
            (async () => {
              let userRole = "tecnico";
              let userName = user.displayName || (user.email ? user.email.split("@")[0] : "Utilizador Técnico");

              if (user.email === "josuefranciscojaime@gmail.com") {
                userRole = "admin";
                userName = "Josué Francisco Jaime";
              } else if (user.email === "amatec.electronica@gmail.com") {
                userRole = "gerente";
                userName = "Ama Tec";
              }

              // Create local profile immediately to prevent UI blocking
              const localUser: AppUser = {
                id: user.uid,
                uid: user.uid,
                name: userName,
                email: user.email || "",
                role: userRole as any,
                companyId: "amatec",
                status: "active",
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
                if (user.email && user.email !== "josuefranciscojaime@gmail.com" && user.email !== "amatec.electronica@gmail.com") {
                  try {
                    const q = query(collection(db, "users"), where("email", "==", user.email));
                    const snap = await getDocs(q);
                    if (!snap.empty) {
                      const existingData = snap.docs[0].data();
                      if (existingData.role) userRole = existingData.role;
                      if (existingData.name) userName = existingData.name;
                    }
                  } catch (queryErr) {
                    console.warn("Could not query existing user by email, proceeding with default profile:", queryErr);
                  }
                }

                await setDoc(doc(db, "users", user.uid), {
                  uid: user.uid,
                  name: userName,
                  email: user.email || "",
                  role: userRole,
                  companyId: "amatec",
                  status: "active",
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }, { merge: true });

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
        const cachedUserStr = localStorage.getItem(`cached_user_${user.uid}`);
        let restoredUser: AppUser | null = null;
        if (cachedUserStr) {
          try {
            restoredUser = JSON.parse(cachedUserStr);
          } catch (e) {
            console.warn("Error parsing cached user data:", e);
          }
        }

        if (!restoredUser) {
          restoredUser = {
            id: user.uid,
            uid: user.uid,
            name: user.displayName || (user.email === "josuefranciscojaime@gmail.com" ? "Josué Jaime" : user.email ? user.email.split("@")[0] : "Utilizador"),
            email: user.email || "",
            role: user.email === "josuefranciscojaime@gmail.com" ? "admin" : "tecnico",
            companyId: "amatec",
            status: "active",
            createdAt: new Date().toISOString(),
          } as AppUser;
        }

        setCurrentUserData(restoredUser);
        setAuthLoading(false);
      },
    );

    return () => {
      unsubUser();
      if (unsubEmpresa) unsubEmpresa();
    };
  }, [user?.uid]);

  return (
    <AuthContext.Provider
      value={{ user, currentUserData, companyInfo, authLoading, authError, clearAuthError }}
    >
      {children}
    </AuthContext.Provider>
  );
};
