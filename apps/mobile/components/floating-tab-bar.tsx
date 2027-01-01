import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";

import { useAuth } from "@/lib/auth-context";
import { absoluteMediaUrl } from "@/lib/config";
import { useI18n } from "@/lib/i18n-context";
import { useNotifications } from "@/lib/notifications-context";
import { TAB_BAR_HEIGHT, useTabBarBottomOffset } from "@/lib/tab-bar-inset";

const icons = {
  index: "home",
  create: "plus-circle",
  trips: "briefcase",
  messages: "message-circle",
  profile: "user",
} as const;

/** Peso relativo de la pestaña activa frente a las inactivas. */
const ACTIVE_WEIGHT = 1.45;
const INACTIVE_WEIGHT = 0.75;
const ROW_PADDING = 6;
const PILL_HEIGHT = TAB_BAR_HEIGHT - ROW_PADDING * 2;
/**
 * Usa la API Animated del núcleo de React Native: no depende de módulos
 * nativos adicionales y funciona igual en Expo Go y en development builds.
 */
const SPRING = { damping: 20, stiffness: 220, mass: 0.9 } as const;

/**
 * En Android, expo-blur solo difumina lo que esté dentro de un BlurTargetView
 * (habría que envolver el contenido de cada pestaña). Sin él, la barra es
 * semitransparente sin desenfoque, con un velo más denso para que el texto que
 * pasa por detrás no compita con los iconos.
 */
const HAS_BLUR = Platform.OS !== "android";
const GLASS_VEIL = HAS_BLUR
  ? "rgba(255, 255, 255, 0.3)"
  : "rgba(255, 255, 255, 0.82)";
/** Sombra exterior: a diferencia de `elevation`, no se ve a través del cristal. */
const GLASS_SHADOW =
  "0px 8px 24px rgba(15, 23, 42, 0.16), 0px 0px 1px rgba(15, 23, 42, 0.3)";
/** Oscuros para que se lean también con fotos u otro contenido oscuro detrás. */
const ACTIVE_COLOR = "#064297";
const INACTIVE_COLOR = "#1E293B";

/** Posición animada de la pestaña activa (índice continuo). */
function useAnimatedIndex(index: number) {
  const [position] = useState(() => new Animated.Value(index));

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduceMotion) => {
        if (cancelled) return;
        if (reduceMotion) {
          position.stopAnimation();
          position.setValue(index);
          return;
        }
        Animated.spring(position, {
          toValue: index,
          ...SPRING,
          useNativeDriver: false,
        }).start();
      });
    return () => {
      cancelled = true;
    };
  }, [index, position]);

  return position;
}

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const bottomOffset = useTabBarBottomOffset();
  const { profile } = useAuth();
  const { t } = useI18n();
  const { unreadChatCount } = useNotifications();
  const avatar = absoluteMediaUrl(profile?.image ?? null);
  const [innerWidth, setInnerWidth] = useState(0);
  const tabCount = state.routes.length;
  const unit =
    innerWidth / (ACTIVE_WEIGHT + INACTIVE_WEIGHT * Math.max(tabCount - 1, 0));
  const measured = unit > 0;

  const position = useAnimatedIndex(state.index);

  const onRowLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width - ROW_PADDING * 2;
    if (Math.abs(width - innerWidth) > 0.5) setInnerWidth(width);
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: bottomOffset,
        alignItems: "center",
        paddingHorizontal: 20,
        backgroundColor: "transparent",
      }}
    >
      {/* Capa de sombra: sin overflow, que la recortaría. */}
      <View
        style={{
          width: "100%",
          maxWidth: 440,
          height: TAB_BAR_HEIGHT,
          borderRadius: TAB_BAR_HEIGHT / 2,
          boxShadow: GLASS_SHADOW,
        }}
      >
        {/* Cápsula recortada: el blur hereda las esquinas redondeadas. */}
        <View
          style={{
            flex: 1,
            borderRadius: TAB_BAR_HEIGHT / 2,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: "rgba(255, 255, 255, 0.55)",
            borderTopColor: "rgba(255, 255, 255, 0.95)",
          }}
        >
          {HAS_BLUR ? (
            <BlurView
              intensity={90}
              tint="systemUltraThinMaterialLight"
              style={[
                StyleSheet.absoluteFill,
                { borderRadius: TAB_BAR_HEIGHT / 2, overflow: "hidden" },
              ]}
            />
          ) : null}
          <View
            onLayout={onRowLayout}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              padding: ROW_PADDING,
              backgroundColor: GLASS_VEIL,
            }}
          >
            {measured ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  {
                    position: "absolute",
                    top: ROW_PADDING,
                    left: ROW_PADDING,
                    width: ACTIVE_WEIGHT * unit,
                    height: PILL_HEIGHT,
                    borderRadius: PILL_HEIGHT / 2,
                    backgroundColor: "rgba(219, 234, 254, 0.8)",
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.9)",
                    transform: [
                      {
                        translateX: Animated.multiply(
                          position,
                          INACTIVE_WEIGHT * unit,
                        ),
                      },
                    ],
                  },
                ]}
              />
            ) : null}
            {state.routes.map((route, index) => {
              const focused = state.index === index;
              const descriptor = descriptors[route.key];
              const label = String(descriptor.options.title ?? route.name);
              const badge = route.name === "messages" ? unreadChatCount : 0;
              const onPress = () => {
                const event = emitter.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented)
                  navigateToTab(route.key);
              };

              return (
                <TabButton
                  key={route.key}
                  index={index}
                  position={position}
                  focused={focused}
                  unit={unit}
                  accessibilityLabel={
                    badge
                      ? `${label}, ${t("unreadCount", { count: badge })}`
                      : label
                  }
                  onPress={onPress}
                  onLongPress={() =>
                    emitter.emit({ type: "tabLongPress", target: route.key })
                  }
                >
                  {route.name === "profile" && avatar ? (
                    <Image
                      source={{ uri: avatar }}
                      className={`h-6 w-6 rounded-full ${focused ? "border-2 border-brand-600" : "border border-slate-800"}`}
                    />
                  ) : (
                    <Feather
                      name={icons[route.name as keyof typeof icons] ?? "circle"}
                      size={21}
                      color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
                    />
                  )}
                  {focused ? (
                    <Animated.Text
                      style={{
                        color: ACTIVE_COLOR,
                        opacity: labelOpacity(position, index),
                      }}
                      numberOfLines={1}
                      className="max-w-20 text-xs font-extrabold"
                    >
                      {label}
                    </Animated.Text>
                  ) : null}
                  {badge ? (
                    <View
                      accessible={false}
                      className="absolute right-1 top-0.5 min-w-5 items-center rounded-full border border-white/80 bg-red-600 px-1"
                    >
                      <Text className="text-[10px] font-bold leading-5 text-white">
                        {badge > 99 ? "99+" : badge}
                      </Text>
                    </View>
                  ) : null}
                </TabButton>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

function labelOpacity(position: Animated.Value, index: number) {
  return position.interpolate({
    inputRange: [index - 0.6, index, index + 0.6],
    outputRange: [0, 1, 0],
    extrapolate: "clamp",
  });
}

function TabButton({
  index,
  position,
  focused,
  unit,
  accessibilityLabel,
  onPress,
  onLongPress,
  children,
}: {
  index: number;
  position: Animated.Value;
  focused: boolean;
  unit: number;
  accessibilityLabel: string;
  onPress: () => void;
  onLongPress: () => void;
  children: React.ReactNode;
}) {
  const measured = unit > 0;
  // Misma posición animada que el indicador: ambos avanzan sincronizados.
  const width = position.interpolate({
    inputRange: [index - 1, index, index + 1],
    outputRange: [
      INACTIVE_WEIGHT * unit,
      ACTIVE_WEIGHT * unit,
      INACTIVE_WEIGHT * unit,
    ],
    extrapolate: "clamp",
  });

  return (
    <Animated.View
      style={[
        { height: PILL_HEIGHT },
        measured
          ? { width }
          : { flex: focused ? ACTIVE_WEIGHT : INACTIVE_WEIGHT },
      ]}
    >
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: focused }}
        onPress={onPress}
        onLongPress={onLongPress}
        className="relative flex-1 flex-row items-center justify-center gap-1.5 overflow-visible px-2"
        style={{ borderRadius: PILL_HEIGHT / 2 }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
