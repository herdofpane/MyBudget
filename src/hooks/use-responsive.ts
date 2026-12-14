import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface ResponsiveMetrics {
  readonly width: number;
  readonly height: number;
  readonly isCompact: boolean;
  readonly isNarrow: boolean;
  readonly isDesktop: boolean;
  readonly tabBarBottomClearance: number;
  readonly modalMaxHeight: number;
}

/**
 * Shared responsive layout hook providing reactive viewport breakpoints,
 * safe-area floating tab bar clearance, and modal height constraints.
 */
export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isCompact = width < 360;
  const isNarrow = width < 420;
  const isDesktop = width >= 768;
  const tabBarBottomClearance = Math.max(insets.bottom, 12) + (isDesktop ? 98 : 92);
  const modalMaxHeight = Math.max(320, Math.round(height * 0.88));

  return {
    width,
    height,
    isCompact,
    isNarrow,
    isDesktop,
    tabBarBottomClearance,
    modalMaxHeight,
  };
}
