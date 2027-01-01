import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { LoadingScreen } from "@/components/loading-screen";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { I18nProvider } from "@/lib/i18n-context";
import { NotificationsProvider } from "@/lib/notifications-context";
import { preloadReducedMotionPreference } from "@/lib/use-reduced-motion";

import "../global.css";

export default function RootLayout() {
  useEffect(() => {
    void preloadReducedMotionPreference();
  }, []);

  return (
    <I18nProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <NotificationsProvider>
          <AuthGate />
        </NotificationsProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

function AuthGate() {
  const { status, profile } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (status === "loading") return;
    const area = segments[0];
    if (status === "signedOut" && area !== "acceso" && area !== "auth") {
      router.replace("/acceso");
      return;
    }
    if (
      status === "signedIn" &&
      !profile?.profileComplete &&
      area !== "perfil-configuracion"
    ) {
      router.replace("/perfil-configuracion");
      return;
    }
    if (
      status === "signedIn" &&
      profile?.profileComplete &&
      (area === "acceso" || area === "perfil-configuracion" || area === "auth")
    ) {
      router.replace("/(tabs)");
    }
  }, [profile?.profileComplete, router, segments, status]);

  if (status === "loading") return <LoadingScreen />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
