import { useState } from "react";
import { Image, Text, View } from "react-native";

import { absoluteMediaUrl } from "@/lib/config";

const sizes = {
  sm: { box: "h-9 w-9", text: "text-xs" },
  md: { box: "h-11 w-11", text: "text-base" },
  fill: { box: "h-full w-full", text: "text-4xl" },
} as const;

/**
 * Remote profile photo with an initial as fallback when there is no image or
 * it fails to load. Decorative: the surrounding control carries the name.
 */
export function Avatar({
  image,
  name,
  size = "md",
  solid = false,
}: {
  image: string | null | undefined;
  name: string | null | undefined;
  size?: keyof typeof sizes;
  /** Brand-filled fallback (used for the signed-in user). */
  solid?: boolean;
}) {
  const url = absoluteMediaUrl(image ?? null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { box, text } = sizes[size];
  if (url && failedUrl !== url)
    return (
      <Image
        aria-hidden
        source={{ uri: url }}
        onError={() => setFailedUrl(url)}
        className={`${box} rounded-full bg-slate-200`}
      />
    );
  return (
    <View
      aria-hidden
      className={`${box} items-center justify-center rounded-full ${solid ? "bg-brand-500" : "bg-brand-50"}`}
    >
      <Text
        className={`${text} font-bold ${solid ? "text-white" : "text-brand-600"}`}
      >
        {(name?.trim() || "V")[0]?.toUpperCase()}
      </Text>
    </View>
  );
}
