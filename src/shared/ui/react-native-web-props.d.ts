import 'react-native';
import type { AriaAttributes } from 'react';

// Vite aliases react-native to react-native-web. Keep its existing DOM props
// available when npm installs React Native's peer types as well.
declare module 'react-native' {
  interface ViewProps {
    dataSet?: Record<string, string>;
  }
  interface TextProps {
    dataSet?: Record<string, string>;
  }
  interface TextInputProps {
    dataSet?: Record<string, string>;
    'aria-describedby'?: AriaAttributes['aria-describedby'];
    'aria-invalid'?: AriaAttributes['aria-invalid'];
  }
}
