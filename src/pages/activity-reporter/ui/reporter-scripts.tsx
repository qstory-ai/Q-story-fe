import { createContext, useContext } from 'react';

import { DEFAULT_REPORTER_SCRIPTS, type ReporterScripts } from '../model/script';

/** 페이지가 DB 문구(REPORTER)로 한 번 만든 화면 글을 화면 조각들에 내려 준다. */
export const ReporterScriptsContext = createContext<ReporterScripts>(DEFAULT_REPORTER_SCRIPTS);
export const useReporterScripts = () => useContext(ReporterScriptsContext);
