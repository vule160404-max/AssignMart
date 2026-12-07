"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export interface UserUiPreferences {
  hideHeaderBalance: boolean;
  reducedMotion: boolean;
  deadlineReminderLeadHours: 6 | 12 | 24;
  compactOrderCards: boolean;
}

export const DEFAULT_UI_PREFERENCES: UserUiPreferences = {
  hideHeaderBalance: false,
  reducedMotion: false,
  deadlineReminderLeadHours: 6,
  compactOrderCards: false,
};

const STORAGE_KEY_PREFIX = "assignmart_ui_prefs_v1_";

export function readUserUiPreferences(userId?: string | null): UserUiPreferences {
  if (typeof window === "undefined") return DEFAULT_UI_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(
      `${STORAGE_KEY_PREFIX}${userId || "default"}`
    );
    if (!raw) return DEFAULT_UI_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserUiPreferences>;
    return {
      hideHeaderBalance: Boolean(parsed.hideHeaderBalance),
      reducedMotion: Boolean(parsed.reducedMotion),
      deadlineReminderLeadHours:
        parsed.deadlineReminderLeadHours === 12 ||
        parsed.deadlineReminderLeadHours === 24
          ? parsed.deadlineReminderLeadHours
          : 6,
      compactOrderCards: Boolean(parsed.compactOrderCards),
    };
  } catch {
    return DEFAULT_UI_PREFERENCES;
  }
}

export function writeUserUiPreferences(
  userId: string | null | undefined,
  prefs: UserUiPreferences
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${userId || "default"}`,
      JSON.stringify(prefs)
    );
    document.documentElement.dataset.reducedMotion = prefs.reducedMotion
      ? "true"
      : "false";
    window.dispatchEvent(
      new CustomEvent("assignmart:prefs-changed", { detail: prefs })
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function openSettingsModal(
  tab: "profile" | "preferences" | "withdraw" | "topup" | "bank" = "profile"
): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("assignmart:open-settings", { detail: { tab } })
  );
}

export function PageTransitionShell({
  userId,
  children,
}: {
  userId?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  useEffect(() => {
    if (userId && typeof document !== "undefined") {
      document.cookie =
        "am_has_session=1; path=/; max-age=1209600; SameSite=Lax";
    }
    const syncMotion = () => {
      const prefs = readUserUiPreferences(userId);
      document.documentElement.dataset.reducedMotion = prefs.reducedMotion
        ? "true"
        : "false";
    };
    syncMotion();
    window.addEventListener("assignmart:prefs-changed", syncMotion);
    return () => {
      window.removeEventListener("assignmart:prefs-changed", syncMotion);
    };
  }, [userId]);

  return (
    <div key={pathname} className="am-page-enter flex flex-1 flex-col">
      {children}
    </div>
  );
}
