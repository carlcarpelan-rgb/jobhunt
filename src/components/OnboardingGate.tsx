"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";

/** Skickar nya användare till onboardingen först. */
export function OnboardingGate() {
  const { data, loaded } = useStore();
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (loaded && !data.profile.onboarded && path !== "/valkommen") router.replace("/valkommen");
  }, [loaded, data.profile.onboarded, path, router]);
  return null;
}
