import { createContext, useContext } from 'react';
import type { QaAccess } from '@/entities/auth';

export const QaAccessContext = createContext<QaAccess>({ status: 'NOT_REQUESTED', canUseQa: false, canManageAccounts: false });
export const useQaAccess = () => useContext(QaAccessContext);
