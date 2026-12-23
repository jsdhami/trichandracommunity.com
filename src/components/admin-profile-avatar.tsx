"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export function AdminProfileAvatar({
  name,
  avatarUrl,
  size = 44,
}: {
  name: string;
  avatarUrl: string;
  size?: number;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";

  useEffect(() => {
    setImageFailed(false);
  }, [avatarUrl]);

  return (
    <span className="admin-profile-avatar" style={{ width: size, height: size }} aria-hidden="true">
      {avatarUrl && !imageFailed
        ? <Image src={avatarUrl} alt="" width={size} height={size} unoptimized onError={() => setImageFailed(true)} />
        : <span aria-hidden="true">{initials}</span>}
    </span>
  );
}
