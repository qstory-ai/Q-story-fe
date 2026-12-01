import { createContext, useContext } from 'react';

import { DEFAULT_ROBOT_COPY, type RobotCopy } from '../model/script';

/** 페이지가 DB 문구(ROBOT)와 아이 이름으로 한 번 만든 문구를 화면 조각들에 내려 준다. */
export const RobotCopyContext = createContext<RobotCopy>(DEFAULT_ROBOT_COPY);
export const useRobotCopy = () => useContext(RobotCopyContext);
