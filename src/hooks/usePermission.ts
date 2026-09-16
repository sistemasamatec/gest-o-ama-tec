import { useAuth } from "../contexts/AuthContext";
import { hasPermission, Action } from "../utils/rbac";
import { UserRole } from "../types";

export const usePermission = () => {
  const { currentUserData } = useAuth();

  const can = (action: Action): boolean => {
    return hasPermission(currentUserData, action);
  };

  return {
    can,
    role: currentUserData?.role as UserRole | undefined,
    user: currentUserData,
  };
};
