import { useAuth } from "../contexts/AuthContext";
import { hasPermission, normalizeRole, Action } from "../utils/rbac";
import { UserRole } from "../types";

export const usePermission = () => {
  const { currentUserData } = useAuth();

  const can = (action: Action): boolean => {
    return hasPermission(currentUserData, action);
  };

  const normalizedRole = normalizeRole(
    (currentUserData as any)?.role ||
      (currentUserData as any)?.perfil ||
      (currentUserData as any)?.funcao
  );

  return {
    can,
    role: normalizedRole as UserRole | undefined,
    user: currentUserData,
  };
};
