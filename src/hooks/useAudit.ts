import { auth } from '../firebase';
import { syncAddDoc as addDoc } from '../lib/syncOperations';
import { collection } from 'firebase/firestore';
import { db } from '../firebase';
import { AuditLog } from '../types';
import { useAuth } from '../contexts/AuthContext';

export const useAudit = () => {
  const { currentUserData } = useAuth(); // Import company context safely

  const logAction = async (
    action: string,
    module: AuditLog['module'],
    details: string,
    oldValue?: any,
    newValue?: any,
    customUserName?: string
  ) => {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const payload: any = {
        companyId: currentUserData?.companyId || '',
        userId: user.uid,
        userName: customUserName || user.displayName || user.email || 'Unknown',
        action,
        module,
        details,
        oldValue: oldValue || null,
        newValue: newValue || null,
        timestamp: new Date().toISOString()
      };
      
      
      await addDoc(collection(db, 'audit_logs'), payload);
    } catch (error) {
      console.error('Error logging action:', error);
      throw error; // Or let the caller decide
    }
  };

  return { logAction };
};
