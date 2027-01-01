import type {
  CreateTripInput,
  MobileProfile,
  SupportedLocale,
} from "@viajeroshub/shared";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { Alert } from "react-native";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { api } from "@/lib/api";
import { WEB_URL } from "@/lib/config";
import { useI18n } from "@/lib/i18n-context";
import { PUSH_TOKEN_KEY } from "@/lib/push-constants";
import {
  createUnauthorizedHandler,
  SESSION_KEY,
  withUnauthorized,
} from "@/lib/auth-session";

WebBrowser.maybeCompleteAuthSession();

const PENDING_VERIFIER_KEY = "viajeroshub.pkce-verifier";
type AuthContextValue = {
  status: "loading" | "signedOut" | "signedIn";
  profile: MobileProfile | null;
  handleUnauthorized: () => Promise<void>;
  signIn: () => Promise<void>;
  completeSignIn: (url: string) => Promise<void>;
  signOut: () => Promise<void>;
  signOutEverywhere: () => Promise<void>;
  saveProfile: (formData: FormData) => Promise<MobileProfile>;
  refreshProfile: () => Promise<void>;
  createTrip: (input: CreateTripInput) => ReturnType<typeof api.createTrip>;
  listMyTrips: (locale?: SupportedLocale) => ReturnType<typeof api.listMyTrips>;
  getTrip: (
    slug: string,
    locale?: SupportedLocale,
  ) => ReturnType<typeof api.getTrip>;
  getTripChat: (
    slug: string,
    after?: string,
  ) => ReturnType<typeof api.getTripChat>;
  listTripConversations: () => ReturnType<typeof api.listTripConversations>;
  sendTripMessage: (
    slug: string,
    content: string,
  ) => ReturnType<typeof api.sendTripMessage>;
  subscribeTripChat: (
    slug: string,
    onMessages: () => void,
    signal: AbortSignal,
    onConnected?: () => void,
  ) => ReturnType<typeof api.subscribeTripChat>;
  joinTrip: (slug: string) => ReturnType<typeof api.joinTrip>;
  archiveTrip: (slug: string) => ReturnType<typeof api.archiveTrip>;
  leaveTrip: (slug: string) => ReturnType<typeof api.leaveTrip>;
  reviewTripJoinRequest: (
    slug: string,
    requestId: string,
    action: "accept" | "reject",
  ) => ReturnType<typeof api.reviewTripJoinRequest>;
  listNotifications: () => ReturnType<typeof api.listNotifications>;
  markNotificationRead: (
    input: { notificationId: string } | { all: true },
  ) => ReturnType<typeof api.markNotificationRead>;
  subscribeNotifications: (
    onNotifications: () => void,
    signal: AbortSignal,
    onConnected?: () => void,
  ) => ReturnType<typeof api.subscribeNotifications>;
  registerPushToken: (
    pushToken: string,
    platform: "ios" | "android",
    locale: SupportedLocale,
  ) => ReturnType<typeof api.registerPushToken>;
  getTripNotificationPreferences: (
    slug: string,
  ) => ReturnType<typeof api.getTripNotificationPreferences>;
  setTripNotificationPreferences: (
    slug: string,
    chatMuted: boolean,
  ) => ReturnType<typeof api.setTripNotificationPreferences>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<MobileProfile | null>(null);
  const [status, setStatus] = useState<AuthContextValue["status"]>("loading");
  const exchangeRef = useRef<{ code: string; promise: Promise<void> } | null>(
    null,
  );
  const completedCodeRef = useRef<string | null>(null);
  // Latest translator for errors thrown from stable callbacks.
  const { t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const sessionExpired = useCallback(
    () => new Error(tRef.current("sessionExpired")),
    [],
  );
  const unauthorizedHandler = useMemo(
    () =>
      createUnauthorizedHandler({
        clearLocalSession: async () => {
          await SecureStore.deleteItemAsync(SESSION_KEY);
          await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
        },
        setSignedOut: () => {
          setToken(null);
          setProfile(null);
          setStatus("signedOut");
        },
        notifySessionExpired: () => Alert.alert(tRef.current("sessionExpired")),
      }),
    [],
  );
  const runAuthenticated = useCallback(
    <T,>(request: () => Promise<T>) =>
      withUnauthorized(request, unauthorizedHandler.handle),
    [unauthorizedHandler],
  );

  const loadProfile = useCallback(
    async (sessionToken: string) => {
      try {
        const nextProfile = await api.getMobileProfile(sessionToken);
        setToken(sessionToken);
        setProfile(nextProfile);
        setStatus("signedIn");
        unauthorizedHandler.reset();
      } catch (error) {
        if (hasStatus(error, 401)) {
          await SecureStore.deleteItemAsync(SESSION_KEY);
          setToken(null);
          setProfile(null);
          setStatus("signedOut");
          return;
        }
        throw error;
      }
    },
    [unauthorizedHandler],
  );

  useEffect(() => {
    SecureStore.getItemAsync(SESSION_KEY)
      .then((storedToken) => {
        if (!storedToken) {
          setStatus("signedOut");
          return;
        }
        return loadProfile(storedToken);
      })
      .catch(() => setStatus("signedOut"));
  }, [loadProfile]);

  const completeSignIn = useCallback(
    async (url: string) => {
      const code = new URL(url).searchParams.get("code");
      if (!code) throw new Error(tRef.current("accessCodeInvalid"));
      if (completedCodeRef.current === code) return;
      if (exchangeRef.current?.code === code)
        return exchangeRef.current.promise;

      const promise = (async () => {
        const verifier = await SecureStore.getItemAsync(PENDING_VERIFIER_KEY);
        if (!verifier) throw new Error(tRef.current("accessRequestExpired"));
        const nextToken = await api.exchangeMobileCode(code, verifier);
        await SecureStore.setItemAsync(SESSION_KEY, nextToken);
        await SecureStore.deleteItemAsync(PENDING_VERIFIER_KEY);
        completedCodeRef.current = code;
        await loadProfile(nextToken);
      })();
      exchangeRef.current = { code, promise };
      try {
        await promise;
      } finally {
        if (exchangeRef.current?.code === code) exchangeRef.current = null;
      }
    },
    [loadProfile],
  );

  const signIn = useCallback(async () => {
    const verifier = `${Crypto.randomUUID()}${Crypto.randomUUID()}`.replaceAll(
      "-",
      "",
    );
    const challenge = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      verifier,
    );
    const returnTo = Linking.createURL("auth/callback");
    const accessUrl = new URL("/movil/acceso", WEB_URL);
    accessUrl.searchParams.set("returnTo", returnTo);
    accessUrl.searchParams.set("challenge", challenge);
    await SecureStore.setItemAsync(PENDING_VERIFIER_KEY, verifier);

    const result = await WebBrowser.openAuthSessionAsync(
      accessUrl.toString(),
      returnTo,
    );
    if (result.type !== "success") {
      await SecureStore.deleteItemAsync(PENDING_VERIFIER_KEY);
      return;
    }
    await completeSignIn(result.url);
  }, [completeSignIn]);

  const signOut = useCallback(async () => {
    const currentToken = token;
    const pushToken = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
    setToken(null);
    setProfile(null);
    setStatus("signedOut");
    await SecureStore.deleteItemAsync(SESSION_KEY);
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
    if (currentToken && pushToken)
      await api.removePushToken(currentToken, pushToken).catch(() => undefined);
    if (currentToken)
      await api.logoutMobile(currentToken).catch(() => undefined);
  }, [token]);

  const signOutEverywhere = useCallback(async () => {
    if (!token) throw sessionExpired();
    // El servidor también quita los dispositivos de notificaciones. Si falla,
    // la sesión local se mantiene y el error llega a la pantalla.
    await runAuthenticated(() => api.logoutAllMobile(token));
    setToken(null);
    setProfile(null);
    setStatus("signedOut");
    await SecureStore.deleteItemAsync(SESSION_KEY);
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
  }, [runAuthenticated, sessionExpired, token]);

  const saveProfile = useCallback(
    async (formData: FormData) => {
      if (!token) throw sessionExpired();
      const nextProfile = await runAuthenticated(() =>
        api.updateMobileProfile(token, formData),
      );
      setProfile(nextProfile);
      return nextProfile;
    },
    [runAuthenticated, token],
  );

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    const nextProfile = await runAuthenticated(() =>
      api.getMobileProfile(token),
    );
    setProfile(nextProfile);
  }, [runAuthenticated, token]);

  const createTrip = useCallback(
    async (input: CreateTripInput) => {
      if (!token) throw sessionExpired();
      return runAuthenticated(() => api.createTrip(token, input));
    },
    [runAuthenticated, token],
  );

  const listMyTrips = useCallback(
    (locale?: SupportedLocale) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() => api.listMyTrips(token, locale));
    },
    [runAuthenticated, token],
  );

  const getTrip = useCallback(
    (slug: string, locale?: SupportedLocale) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() => api.getTrip(token, slug, locale));
    },
    [runAuthenticated, token],
  );

  const joinTrip = useCallback(
    (slug: string) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() => api.joinTrip(token, slug));
    },
    [runAuthenticated, token],
  );

  const archiveTrip = useCallback(
    (slug: string) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() => api.archiveTrip(token, slug));
    },
    [runAuthenticated, token],
  );

  const leaveTrip = useCallback(
    (slug: string) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() => api.leaveTrip(token, slug));
    },
    [runAuthenticated, token],
  );

  const getTripChat = useCallback(
    (slug: string, after?: string) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() => api.getTripChat(token, slug, after));
    },
    [runAuthenticated, token],
  );

  const listTripConversations = useCallback(() => {
    if (!token) return Promise.reject(sessionExpired());
    return runAuthenticated(() => api.listTripConversations(token));
  }, [runAuthenticated, token]);

  const sendTripMessage = useCallback(
    (slug: string, content: string) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() => api.sendTripMessage(token, slug, content));
    },
    [runAuthenticated, token],
  );

  const subscribeTripChat = useCallback(
    (
      slug: string,
      onMessages: () => void,
      signal: AbortSignal,
      onConnected?: () => void,
    ) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() =>
        api.subscribeTripChat(token, slug, onMessages, signal, onConnected),
      );
    },
    [runAuthenticated, token],
  );

  const reviewTripJoinRequest = useCallback(
    (slug: string, requestId: string, action: "accept" | "reject") => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() =>
        api.reviewTripJoinRequest(token, slug, requestId, { action }),
      );
    },
    [runAuthenticated, token],
  );

  const listNotifications = useCallback(() => {
    if (!token) return Promise.reject(sessionExpired());
    return runAuthenticated(() => api.listNotifications(token));
  }, [runAuthenticated, token]);

  const markNotificationRead = useCallback(
    (input: { notificationId: string } | { all: true }) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() => api.markNotificationRead(token, input));
    },
    [runAuthenticated, token],
  );

  const subscribeNotifications = useCallback(
    (
      onNotifications: () => void,
      signal: AbortSignal,
      onConnected?: () => void,
    ) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() =>
        api.subscribeNotifications(token, onNotifications, signal, onConnected),
      );
    },
    [runAuthenticated, token],
  );

  const registerPushToken = useCallback(
    (
      pushToken: string,
      platform: "ios" | "android",
      locale: SupportedLocale,
    ) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() =>
        api.registerPushToken(token, {
          token: pushToken,
          platform,
          locale,
        }),
      );
    },
    [runAuthenticated, token],
  );

  const getTripNotificationPreferences = useCallback(
    (slug: string) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() =>
        api.getTripNotificationPreferences(token, slug),
      );
    },
    [runAuthenticated, token],
  );

  const setTripNotificationPreferences = useCallback(
    (slug: string, chatMuted: boolean) => {
      if (!token) return Promise.reject(sessionExpired());
      return runAuthenticated(() =>
        api.setTripNotificationPreferences(token, slug, { chatMuted }),
      );
    },
    [runAuthenticated, token],
  );

  const value = useMemo(
    () => ({
      status,
      profile,
      handleUnauthorized: unauthorizedHandler.handle,
      signIn,
      completeSignIn,
      signOut,
      signOutEverywhere,
      saveProfile,
      refreshProfile,
      createTrip,
      listMyTrips,
      getTrip,
      getTripChat,
      listTripConversations,
      sendTripMessage,
      subscribeTripChat,
      joinTrip,
      archiveTrip,
      leaveTrip,
      reviewTripJoinRequest,
      listNotifications,
      markNotificationRead,
      subscribeNotifications,
      registerPushToken,
      getTripNotificationPreferences,
      setTripNotificationPreferences,
    }),
    [
      completeSignIn,
      profile,
      unauthorizedHandler,
      refreshProfile,
      saveProfile,
      signIn,
      signOut,
      signOutEverywhere,
      status,
      createTrip,
      listMyTrips,
      getTrip,
      getTripChat,
      listTripConversations,
      sendTripMessage,
      subscribeTripChat,
      joinTrip,
      archiveTrip,
      leaveTrip,
      reviewTripJoinRequest,
      listNotifications,
      markNotificationRead,
      subscribeNotifications,
      registerPushToken,
      getTripNotificationPreferences,
      setTripNotificationPreferences,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth debe usarse dentro de AuthProvider.");
  return value;
}

function hasStatus(error: unknown, status: number) {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    error.status === status
  );
}
