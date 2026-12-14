"use client";

import { useState } from "react";

export function useSignOut() {
const [signingOut, setSigningOut] = useState(false);

const signOutToHome = async () => {
if (signingOut) return;
setSigningOut(true);

try {
  await fetch("/api/auth/logout", {
    method: "POST",
    cache: "no-store",
  });
} finally {
  if (typeof window !== "undefined") {
    window.location.replace("/");
  }
}
};

return { signOutToHome, signingOut };
}