import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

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
/** Mismo muelle para pestañas e indicador: así avanzan sincronizados. */
const SPRING = { damping: 20, stiffness: 220, mass: 0.9 } as const;

function tabWidth(focused: boolean, unit: number) {
  return (focused ? ACTIVE_WEIGHT : INACTIVE_WEIGHT) * unit;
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
  const { unreadCount } = useNotifications();
  const avatar = absoluteMediaUrl(profile?.image ?? null);
  const [innerWidth, setInnerWidth] = useState(0);
  const tabCount = state.routes.length;
  const unit =
    innerWidth / (ACTIVE_WEIGHT + INACTIVE_WEIGHT * Math.max(tabCount - 1, 0));
  const measured = unit > 0;

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: withSpring(state.index * INACTIVE_WEIGHT * unit, SPRING),
      },
    ],
    width: withSpring(ACTIVE_WEIGHT * unit, SPRING),
  }));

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
      {/* Capa de sombra: sin overflow para que iOS pueda dibujarla. */}
      <View
        style={{
          width: "100%",
          maxWidth: 440,
          height: TAB_BAR_HEIGHT,
          borderRadius: TAB_BAR_HEIGHT / 2,
          backgroundColor:
            Platform.OS === "android" ? "#FFFFFF" : "transparent",
          shadowColor: "#0F172A",
          shadowOpacity: 0.18,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        }}
      >
        {/* Cápsula recortada: el blur hereda las esquinas redondeadas. */}
        <View
          style={{
            flex: 1,
            borderRadius: TAB_BAR_HEIGHT / 2,
            overflow: "hidden",
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: "rgba(15, 23, 42, 0.08)",
          }}
        >
          <BlurView
            intensity={80}
            tint="systemChromeMaterialLight"
            blurMethod="dimezisBlurViewSdk31Plus"
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: TAB_BAR_HEIGHT / 2, overflow: "hidden" },
            ]}
          />
          <View
            onLayout={onRowLayout}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              padding: ROW_PADDING,
              backgroundColor: "rgba(255, 255, 255, 0.72)",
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
                    height: PILL_HEIGHT,
                    borderRadius: PILL_HEIGHT / 2,
                    backgroundColor: "rgba(219, 234, 254, 0.95)",
                  },
                  indicatorStyle,
                ]}
              />
            ) : null}
            {state.routes.map((route, index) => {
              const focused = state.index === index;
              const descriptor = descriptors[route.key];
              const label = String(descriptor.options.title ?? route.name);
              const badge = route.name === "messages" ? unreadCount : 0;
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
                      className={`h-6 w-6 rounded-full ${focused ? "border-2 border-brand-600" : "border border-slate-600"}`}
                    />
                  ) : (
                    <Feather
                      name={icons[route.name as keyof typeof icons] ?? "circle"}
                      size={21}
                      color={focused ? "#0857C9" : "#334155"}
                    />
                  )}
                  {focused ? (
                    <Animated.Text
                      entering={FadeIn.duration(220).delay(60)}
                      numberOfLines={1}
                      className="text-brand-700 max-w-20 text-xs font-extrabold"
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

function TabButton({
  focused,
  unit,
  accessibilityLabel,
  onPress,
  onLongPress,
  children,
}: {
  focused: boolean;
  unit: number;
  accessibilityLabel: string;
  onPress: () => void;
  onLongPress: () => void;
  children: React.ReactNode;
}) {
  const measured = unit > 0;
  const widthStyle = useAnimatedStyle(() =>
    measured ? { width: withSpring(tabWidth(focused, unit), SPRING) } : {},
  );

  return (
    <Animated.View
      style={[
        { height: PILL_HEIGHT },
        measured ? null : { flex: focused ? ACTIVE_WEIGHT : INACTIVE_WEIGHT },
        widthStyle,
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
