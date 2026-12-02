import { createContext, useContext } from 'react';
import type { QaActivity } from './catalog';

/** Only the server-approved QA route provides this context. Public activity URLs never read QA query parameters. */
export type QaSession = {
  activity: QaActivity;
  step: string;
  guest: { id: string; name: string } | null;
  imageUrl: string | null;
};
export const QaSessionContext = createContext<QaSession | null>(null);
export const useQaSession = () => useContext(QaSessionContext);
