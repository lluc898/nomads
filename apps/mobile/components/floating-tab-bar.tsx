import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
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
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              padding: 6,
              backgroundColor: "rgba(255, 255, 255, 0.72)",
            }}
          >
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
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityLabel={
                    badge
                      ? `${label}, ${t("unreadCount", { count: badge })}`
                      : label
                  }
                  accessibilityState={{ selected: focused }}
                  onPress={onPress}
                  onLongPress={() =>
                    emitter.emit({ type: "tabLongPress", target: route.key })
                  }
                  className="relative min-w-11 flex-row items-center justify-center gap-1.5 px-2"
                  style={{
                    height: TAB_BAR_HEIGHT - 12,
                    borderRadius: (TAB_BAR_HEIGHT - 12) / 2,
                    flex: focused ? 1.45 : 0.75,
                    backgroundColor: focused
                      ? "rgba(219, 234, 254, 0.9)"
                      : "transparent",
                  }}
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
                    <Text
                      numberOfLines={1}
                      className="text-brand-700 max-w-20 text-xs font-extrabold"
                    >
                      {label}
                    </Text>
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
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}
