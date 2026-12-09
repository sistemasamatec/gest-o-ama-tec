import { useCallback, useMemo } from "react";
import { useAuth } from "../contexts/AuthContext";
import { hasPermission, normalizeRole, Action } from "../utils/rbac";
import { UserRole } from "../types";

export const usePermission = () => {
  const { currentUserData } = useAuth();

  const can = useCallback(
    (action: Action): boolean => {
      return hasPermission(currentUserData, action);
    },
    [currentUserData]
  );

  const normalizedRole = useMemo(
    () =>
      normalizeRole(
        (currentUserData as any)?.role ||
          (currentUserData as any)?.perfil ||
          (currentUserData as any)?.funcao
      ) as UserRole | undefined,
    [currentUserData]
  );

  return useMemo(
    () => ({
      can,
      role: normalizedRole,
      user: currentUserData,
    }),
    [can, normalizedRole, currentUserData]
  );
};
