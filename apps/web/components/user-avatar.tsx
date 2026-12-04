"use client";

import Image from "next/image";
import { useState } from "react";

import { useI18n } from "./i18n-provider";

type UserAvatarProps = {
  image: string | null;
  name: string | null;
  username?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
};

const sizeClasses = {
  xs: "size-8 text-xs",
  sm: "size-10 text-sm",
  md: "size-16 text-xl",
  lg: "size-28 text-3xl",
};

const imageSizes = {
  xs: 32,
  sm: 40,
  md: 64,
  lg: 112,
};

export function UserAvatar({
  image,
  name,
  username,
  size = "md",
}: UserAvatarProps) {
  const { t } = useI18n();
  const accessibleName = username ? `@${username}` : (name ?? t("traveler"));
  const initial = (name ?? username ?? "V").trim().charAt(0).toUpperCase();
  // Guarda la URL que falló: si cambia `image`, se vuelve a intentar cargar.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(image) && failedSrc !== image;

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full bg-blue-100 font-extrabold text-[#0857C9] ring-4 ring-white ${sizeClasses[size]}`}
    >
      {image && showImage ? (
        <Image
          key={image}
          src={image}
          onError={() => setFailedSrc(image)}
          alt={t("avatarAlt", { name: accessibleName })}
          width={imageSizes[size]}
          height={imageSizes[size]}
          className="size-full object-cover"
          unoptimized
        />
      ) : (
        <span
          className="flex size-full items-center justify-center"
          aria-hidden
        >
          {initial}
        </span>
      )}
    </div>
  );
}
