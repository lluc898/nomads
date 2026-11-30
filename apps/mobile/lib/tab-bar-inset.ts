import { createContext, useContext } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Altura visible de la isla de navegación flotante. */
export const TAB_BAR_HEIGHT = 64;
/** Separación mínima entre la isla y el borde inferior de la pantalla. */
export const TAB_BAR_BOTTOM_GAP = 12;

export function useTabBarBottomOffset() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, TAB_BAR_BOTTOM_GAP);
}

/** true en pantallas montadas dentro del navegador de pestañas. */
export const TabBarContext = createContext(false);

/**
 * Espacio inferior que deben reservar los scrolls de las pestañas para que
 * el último contenido no quede oculto bajo la isla flotante.
 */
export function useTabBarInset() {
  const inTabs = useContext(TabBarContext);
  const offset = useTabBarBottomOffset();
  return inTabs ? TAB_BAR_HEIGHT + offset + 16 : 0;
}
