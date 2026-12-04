import { createContext, useContext, useState, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';

const KidViewportContext = createContext<{ width: number; height: number } | null>(null);

/** Activity dimensions exclude surrounding controls, including the QA toolbar. */
export function useKidViewport() {
  const viewport = useContext(KidViewportContext);
  const window = useWindowDimensions();
  return viewport ?? window;
}

/** Public activities fill the window; embedded activities fill their bounded parent. */
export function KidViewport({ children, embedded = false }: { children: ReactNode; embedded?: boolean }) {
  const window = useWindowDimensions();
  const [layout, setLayout] = useState({ width: window.width, height: window.height });
  return (
    <View
      onLayout={({ nativeEvent: { layout: next } }) => setLayout(previous => previous.width === next.width && previous.height === next.height ? previous : { width: next.width, height: next.height })}
      style={[{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }, !embedded && { height: window.height, maxHeight: window.height }]}
    >
      <KidViewportContext.Provider value={layout}>{children}</KidViewportContext.Provider>
    </View>
  );
}
