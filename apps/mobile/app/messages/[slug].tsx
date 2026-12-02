import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { TripChat } from "@/components/trip-chat";

export default function GroupChatScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  if (!slug) return null;
  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <TripChat slug={slug} standalone />
    </SafeAreaView>
  );
}
