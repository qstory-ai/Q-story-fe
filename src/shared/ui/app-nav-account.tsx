import { createContext, useContext, type ReactNode } from 'react';

/**
 * 넓은 화면 상단바 오른쪽 끝의 계정 칸(보호자 시안 "이아름 보호자", 관리자 시안 "OOO 관리자"). 값이 있으면 AppNavShell이
 * 오른쪽 어두운 사이드바 대신 흰 상단바(로고 · 메뉴 · 계정)를 쓴다.
 * 누가 로그인했는지는 shared가 모르므로 앱 쪽(app/role-nav-account)이 보호자·관리자·선생님일 때만 채운다.
 */
export type AppNavAccount = {
  label: string;
  /** 36px 원 안에 들어갈 그림(아이 아바타 등). 없으면 사람 아이콘. */
  avatar?: ReactNode;
  onPress: () => void;
  /** 메뉴와 계정 칸 사이에 둘 것(관리자·선생님의 알림 종). 보호자는 넘기지 않는다. */
  trailing?: ReactNode;
};

const AppNavAccountContext = createContext<AppNavAccount | null>(null);

export const AppNavAccountProvider = AppNavAccountContext.Provider;

export function useAppNavAccount(): AppNavAccount | null {
  return useContext(AppNavAccountContext);
}
