"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Award,
  ChevronDown,
  FileCheck2,
  LogOut,
  Settings,
  UserCheck,
  Wallet,
} from "lucide-react";
import { AmIcon, AssignMartBrand } from "@/components/icons/AmIcon";
import {
  AccountSettingsModal,
  type SettingsModalTab,
} from "@/components/portal/AccountSettingsModal";
import { BlueVerifiedTick } from "@/components/portal/VerifiedCtvBadge";
import {
  readUserUiPreferences,
  type UserUiPreferences,
} from "@/components/portal/PageTransitionShell";
import {
  getUnifiedWorkspaceNav,
  LIVE_ROUTES,
  MEGA_MENU_GROUPS,
  MEGA_MENU_ORDER,
  type MegaMenuKey,
  NAV_CTA_LINKS,
  NAV_LIVE_LINKS,
  PORTAL_LINKS,
} from "@/config/navigation";
import { getMemberPrimaryBadgeVi } from "@/lib/member-tiers";
import type { SessionUser } from "@/lib/auth";

const MEGA_CLOSE_DELAY_MS = 150;
const NAV_USER_CACHE_KEY = "am_cached_nav_user";

function formatVndClient(val: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.trunc(val))}đ`;
}

function stripLeadingHash(code: string): string {
  return code.replace(/^#+/, "");
}

function memberBadgeLabelVi(user: SessionUser): string {
  return user.memberBadgeLabel || getMemberPrimaryBadgeVi(user);
}

function isWorkspaceNavActive(
  pathname: string | null,
  href: string,
  matchExact?: boolean
): boolean {
  if (!pathname) return false;
  const cleanHref = href.split("?")[0];
  if (matchExact) {
    return pathname === cleanHref;
  }
  return pathname === cleanHref || pathname.startsWith(`${cleanHref}/`);
}

export interface MegaNavbarProps {
  initialUser?: SessionUser | null;
  user?: SessionUser | null;
}

export function MegaNavbar({ initialUser, user }: MegaNavbarProps = {}) {
  const pathname = usePathname();
  const resolvedInitial = user !== undefined ? user : initialUser;

  const [currentUser, setCurrentUser] = useState<SessionUser | null>(
    resolvedInitial ?? null
  );
  const [activeMega, setActiveMega] = useState<MegaMenuKey | null>(null);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileGroup, setMobileGroup] = useState<MegaMenuKey | null>(
    "tinh-nang"
  );
  const [loggingOut, setLoggingOut] = useState(false);

  // Settings & Wallet Modal state
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsModalTab, setSettingsModalTab] =
    useState<SettingsModalTab>("profile");
  const [hideBalance, setHideBalance] = useState(false);

  // Smooth workspace tab sliding pill + optimistic click transition
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const wsListRef = useRef<HTMLDivElement | null>(null);
  const wsLinkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const wsHandedOffRef = useRef(false);
  const [wsSlider, setWsSlider] = useState<{
    left: number;
    width: number;
    visible: boolean;
    animate: boolean;
  }>({ left: 0, width: 0, visible: false, animate: false });

  const navShellRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevPathnameRef = useRef<string | null>(null);
  const triggerRefs = useRef<Record<MegaMenuKey, HTMLButtonElement | null>>({
    "tinh-nang": null,
    "giai-phap": null,
    "ve-san": null,
  });
  const burgerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (resolvedInitial !== undefined) {
      setCurrentUser(resolvedInitial);
      // Sync client hint cookie & cross-layout nav cache when an authenticated server page renders MegaNavbar
      if (typeof document !== "undefined") {
        if (resolvedInitial) {
          document.cookie =
            "am_has_session=1; path=/; max-age=1209600; SameSite=Lax";
          try {
            window.sessionStorage.setItem(
              NAV_USER_CACHE_KEY,
              JSON.stringify(resolvedInitial)
            );
          } catch {
            // Ignore storage errors
          }
        } else {
          try {
            window.sessionStorage.removeItem(NAV_USER_CACHE_KEY);
          } catch {
            // Ignore storage errors
          }
        }
      }
    }
  }, [resolvedInitial]);

  // Zero-flash session restore before paint when navigating from (portal) -> static (public) pages like /check-turnitin
  useLayoutEffect(() => {
    if (resolvedInitial !== undefined || currentUser) return;
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const hasHintCookie = document.cookie
      .split(";")
      .some((p) => p.trim() === "am_has_session=1");
    if (!hasHintCookie) {
      try {
        window.sessionStorage.removeItem(NAV_USER_CACHE_KEY);
      } catch {
        // Ignore storage errors
      }
      return;
    }
    try {
      const raw = window.sessionStorage.getItem(NAV_USER_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SessionUser;
        if (parsed && typeof parsed.id === "string") {
          setCurrentUser(parsed);
        }
      }
    } catch {
      // Ignore malformed cache
    }
  }, [resolvedInitial, currentUser]);

  // Load UI preferences (balance privacy & reduced motion)
  useEffect(() => {
    if (!currentUser) return;
    const syncPrefs = () => {
      const prefs = readUserUiPreferences(currentUser.id);
      setHideBalance(prefs.hideHeaderBalance);
      document.documentElement.dataset.reducedMotion = prefs.reducedMotion
        ? "true"
        : "false";
    };
    syncPrefs();
    const handlePrefEvent = (ev: Event) => {
      const custom = ev as CustomEvent<UserUiPreferences>;
      if (custom.detail) {
        setHideBalance(Boolean(custom.detail.hideHeaderBalance));
      } else {
        syncPrefs();
      }
    };
    window.addEventListener("assignmart:prefs-changed", handlePrefEvent);
    return () => {
      window.removeEventListener("assignmart:prefs-changed", handlePrefEvent);
    };
  }, [currentUser]);

  // Listen to global open-settings modal events from anywhere inside logged-in portals
  useEffect(() => {
    const handleOpenSettings = (ev: Event) => {
      const custom = ev as CustomEvent<{ tab?: SettingsModalTab }>;
      const requestedTab = custom.detail?.tab ?? "profile";
      setSessionMenuOpen(false);
      setMobileOpen(false);
      setSettingsModalTab(requestedTab);
      setSettingsModalOpen(true);
    };
    window.addEventListener("assignmart:open-settings", handleOpenSettings);
    return () => {
      window.removeEventListener("assignmart:open-settings", handleOpenSettings);
    };
  }, []);

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if ("user" in data) {
        const nextUser = (data.user ?? null) as SessionUser | null;
        setCurrentUser(nextUser);
        try {
          if (nextUser) {
            window.sessionStorage.setItem(
              NAV_USER_CACHE_KEY,
              JSON.stringify(nextUser)
            );
          } else {
            window.sessionStorage.removeItem(NAV_USER_CACHE_KEY);
          }
        } catch {
          // Ignore storage errors
        }
      }
    } catch {
      // Ignore background sync failure
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeMegaImmediate = useCallback(() => {
    clearCloseTimer();
    setActiveMega(null);
  }, [clearCloseTimer]);

  const closeAllMenus = useCallback(() => {
    clearCloseTimer();
    setActiveMega(null);
    setSessionMenuOpen(false);
    setMobileOpen(false);
  }, [clearCloseTimer]);

  const openMega = useCallback(
    (key: MegaMenuKey) => {
      clearCloseTimer();
      setSessionMenuOpen(false);
      setActiveMega(key);
    },
    [clearCloseTimer]
  );

  const toggleMega = useCallback(
    (key: MegaMenuKey) => {
      clearCloseTimer();
      setSessionMenuOpen(false);
      setActiveMega((prev) => (prev === key ? null : key));
    },
    [clearCloseTimer]
  );

  const scheduleCloseMega = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setActiveMega(null);
      closeTimerRef.current = null;
    }, MEGA_CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  useEffect(() => {
    closeAllMenus();
    setPendingHref(null);
    const isFirstMount = prevPathnameRef.current === null;
    prevPathnameRef.current = pathname;

    // Auto-open Settings modal when redirected via ?open_settings=withdraw|profile|topup|preferences
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const openTab = url.searchParams.get("open_settings");
      if (
        openTab === "profile" ||
        openTab === "preferences" ||
        openTab === "withdraw" ||
        openTab === "topup" ||
        openTab === "bank"
      ) {
        setSettingsModalTab(openTab);
        setSettingsModalOpen(true);
        url.searchParams.delete("open_settings");
        window.history.replaceState({}, "", url.pathname + url.search);
      }
    }

    // Skip redundant /api/auth/me on route change when Server Layout already provided fresh initialUser
    if (resolvedInitial !== undefined) {
      return;
    }
    const hasHintCookie =
      typeof document !== "undefined" &&
      document.cookie.split(";").some((p) => p.trim() === "am_has_session=1");
    if (!hasHintCookie) {
      return;
    }
    if (!isFirstMount || resolvedInitial === undefined) {
      void fetchMe();
    }
  }, [pathname, resolvedInitial, closeAllMenus, fetchMe]);

  const lastFocusSyncRef = useRef(0);
  useEffect(() => {
    const handleSync = () => {
      void fetchMe();
    };
    const handleFocusSync = () => {
      // Never fire /api/auth/me on window focus for anonymous guests
      if (!currentUser) return;
      const now = Date.now();
      if (now - lastFocusSyncRef.current < 120_000) return;
      lastFocusSyncRef.current = now;
      void fetchMe();
    };
    window.addEventListener("uniescrow:wallet-sync", handleSync);
    window.addEventListener("focus", handleFocusSync);
    return () => {
      window.removeEventListener("uniescrow:wallet-sync", handleSync);
      window.removeEventListener("focus", handleFocusSync);
    };
  }, [fetchMe, currentUser]);

  useEffect(() => {
    return () => {
      clearCloseTimer();
    };
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!activeMega && !mobileOpen && !sessionMenuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        if (activeMega) {
          const triggerEl = triggerRefs.current[activeMega];
          closeMegaImmediate();
          triggerEl?.focus();
        }
        if (sessionMenuOpen) {
          setSessionMenuOpen(false);
        }
        if (mobileOpen) {
          setMobileOpen(false);
          burgerRef.current?.focus();
        }
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        navShellRef.current &&
        target &&
        !navShellRef.current.contains(target)
      ) {
        closeAllMenus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [
    activeMega,
    mobileOpen,
    sessionMenuOpen,
    closeMegaImmediate,
    closeAllMenus,
  ]);

  const activeUsername =
    currentUser?.username ??
    currentUser?.mentorUsername ??
    currentUser?.mentorProfile?.username ??
    null;

  const isSetupComplete = Boolean(
    currentUser &&
      (currentUser.role === "ADMIN" ||
        (currentUser.onboardingCompleted && activeUsername && currentUser.phone))
  );

  const workspaceLinks =
    currentUser && isSetupComplete ? getUnifiedWorkspaceNav(currentUser) : [];

  const activeWorkspaceHref = (() => {
    if (!currentUser) return null;
    if (pendingHref) return pendingHref;
    const matched = workspaceLinks.find((item) =>
      isWorkspaceNavActive(pathname, item.href, item.matchExact)
    );
    return matched?.href ?? null;
  })();

  const measureWorkspaceSlider = useCallback(() => {
    if (!currentUser || !activeWorkspaceHref) {
      setWsSlider((prev) =>
        prev.visible ? { ...prev, visible: false } : prev
      );
      return;
    }
    const activeEl = wsLinkRefs.current[activeWorkspaceHref];
    if (!activeEl) {
      setWsSlider((prev) =>
        prev.visible ? { ...prev, visible: false } : prev
      );
      return;
    }
    const nextLeft = activeEl.offsetLeft;
    const nextWidth = activeEl.offsetWidth;

    // Cross-layout smooth pill handoff: if user just clicked from another workspace route
    // with a different layout shell, seed the pill at the previous tab's geometry and glide in!
    if (!wsHandedOffRef.current && typeof window !== "undefined") {
      wsHandedOffRef.current = true;
      try {
        const raw = window.sessionStorage.getItem("am_ws_prev_pill");
        if (raw) {
          window.sessionStorage.removeItem("am_ws_prev_pill");
          const prevPill = JSON.parse(raw) as {
            left?: number;
            width?: number;
            ts?: number;
          };
          if (
            typeof prevPill.left === "number" &&
            typeof prevPill.width === "number" &&
            typeof prevPill.ts === "number" &&
            Date.now() - prevPill.ts < 1200 &&
            (Math.abs(prevPill.left - nextLeft) > 2 ||
              Math.abs(prevPill.width - nextWidth) > 2)
          ) {
            setWsSlider({
              left: prevPill.left,
              width: prevPill.width,
              visible: true,
              animate: false,
            });
            window.requestAnimationFrame(() => {
              window.requestAnimationFrame(() => {
                setWsSlider({
                  left: nextLeft,
                  width: nextWidth,
                  visible: true,
                  animate: true,
                });
              });
            });
            return;
          }
        }
      } catch {
        // Ignore sessionStorage failures
      }
    }

    setWsSlider((prev) => ({
      left: nextLeft,
      width: nextWidth,
      visible: true,
      animate: prev.visible,
    }));
  }, [currentUser, activeWorkspaceHref]);

  useLayoutEffect(() => {
    measureWorkspaceSlider();
    const listEl = wsListRef.current;
    const onLangChange = () => measureWorkspaceSlider();
    window.addEventListener("assignmart:lang-changed", onLangChange);
    if (!listEl || typeof ResizeObserver === "undefined") {
      return () =>
        window.removeEventListener("assignmart:lang-changed", onLangChange);
    }
    const ro = new ResizeObserver(() => measureWorkspaceSlider());
    ro.observe(listEl);
    return () => {
      ro.disconnect();
      window.removeEventListener("assignmart:lang-changed", onLangChange);
    };
  }, [measureWorkspaceSlider, workspaceLinks.length]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      try {
        window.sessionStorage.removeItem(NAV_USER_CACHE_KEY);
      } catch {
        // Ignore storage errors
      }
      setCurrentUser(null);
      setSettingsModalOpen(false);
      closeAllMenus();
      window.location.assign("/");
    } finally {
      setLoggingOut(false);
    }
  }

  const handleCloseSettingsModal = useCallback(() => {
    setSettingsModalOpen(false);
  }, []);

  function handleOpenModal(tab: SettingsModalTab) {
    closeAllMenus();
    setSettingsModalTab(tab);
    setSettingsModalOpen(true);
  }

  const currentMegaGroup =
    !currentUser && activeMega ? MEGA_MENU_GROUPS[activeMega] : null;
  const cleanCode = currentUser ? stripLeadingHash(currentUser.publicCode) : "";
  const isVerifiedContributor = Boolean(
    currentUser?.mentorProfile?.verificationStatus === "VERIFIED"
  );
  const ownPortal =
    currentUser && !isSetupComplete
      ? { href: "/onboarding", label: "Thiết lập tài khoản" }
      : currentUser && currentUser.role === "ADMIN"
        ? PORTAL_LINKS.ADMIN
        : currentUser
          ? PORTAL_LINKS.CLIENT
          : null;

  const displayedBalance = currentUser
    ? hideBalance
      ? "•••••đ"
      : formatVndClient(currentUser.availableBalance)
    : "";

  return (
    <>
      <header className="am-nav-sticky">
        <div
          ref={navShellRef}
          className={[
            "am-nav-shell",
            currentMegaGroup ? "has-open-mega" : "",
            mobileOpen ? "has-open-drawer" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleCloseMega}
        >
          <div className="am-nav-halo relative overflow-visible">
            {/* Subtle top hairline progress while navigating between logged-in workspace tabs */}
            {pendingHref && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 top-0.5 z-30 h-[2px] overflow-hidden rounded-full bg-[#E5EEFD]"
              >
                <div className="am-route-progress h-full w-full rounded-full bg-[#1D4ED8]" />
              </div>
            )}

            <nav
              className="am-nav-bar gap-2"
              aria-label={
                currentUser
                  ? "Thanh làm việc AssignMart"
                  : "Điều hướng chính AssignMart"
              }
            >
              <AssignMartBrand
                href={currentUser ? (ownPortal?.href ?? "/") : "/"}
                variant="light"
              />

              {/* DESKTOP RIGHT AREA */}
              <div className="am-nav-right">
                {currentUser ? (
                  !isSetupComplete ? (
                    <div className="flex items-center gap-2.5">
                      <Link
                        href={LIVE_ROUTES.turnitinPublic}
                        className={[
                          "am-nav-turnitin-btn",
                          pathname === LIVE_ROUTES.turnitinPublic
                            ? "is-current"
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        aria-current={
                          pathname === LIVE_ROUTES.turnitinPublic
                            ? "page"
                            : undefined
                        }
                      >
                        <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Check Turnitin</span>
                      </Link>
                      <Link
                        href="/onboarding"
                        className="v4-btn-solid v4-btn-sm whitespace-nowrap"
                      >
                        <span>Hoàn tất đặt Username →</span>
                      </Link>
                      <button
                        type="button"
                        disabled={loggingOut}
                        onClick={handleLogout}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  ) : (
                  <>
                    {/* DEDICATED WORKSPACE NAV BAR WITH HARDWARE-ACCELERATED SLIDING PILL */}
                    <div
                      ref={wsListRef}
                      className="am-nav-menu-list relative max-w-full overflow-x-auto rounded-xl bg-[#F7FAFF] p-1 ring-1 ring-[#E5ECF9] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      <span
                        aria-hidden="true"
                        className="am-tab-slider pointer-events-none absolute bottom-1 top-1 left-0 rounded-lg bg-white shadow-[0_2px_8px_rgba(11,37,89,0.09)] ring-1 ring-[#1D4ED8]/15"
                        style={{
                          width: `${wsSlider.width}px`,
                          transform: `translate3d(${wsSlider.left}px, 0, 0)`,
                          opacity: wsSlider.visible ? 1 : 0,
                          transition: wsSlider.animate ? undefined : "none",
                        }}
                      />

                      {workspaceLinks.map((item) => {
                        const isActive = activeWorkspaceHref === item.href;
                        return (
                          <Link
                            key={item.href}
                            ref={(el) => {
                              wsLinkRefs.current[item.href] = el;
                            }}
                            href={item.href}
                            onClick={() => {
                              if (
                                !isWorkspaceNavActive(
                                  pathname,
                                  item.href,
                                  item.matchExact
                                )
                              ) {
                                if (
                                  wsSlider.visible &&
                                  typeof window !== "undefined"
                                ) {
                                  try {
                                    window.sessionStorage.setItem(
                                      "am_ws_prev_pill",
                                      JSON.stringify({
                                        left: wsSlider.left,
                                        width: wsSlider.width,
                                        ts: Date.now(),
                                      })
                                    );
                                  } catch {
                                    // Ignore storage failure
                                  }
                                }
                                setPendingHref(item.href);
                              }
                            }}
                            className={`relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors duration-150 xl:px-3 xl:text-[13px] ${
                              isActive
                                ? "text-[#1D4ED8]"
                                : "text-[#36415C] hover:text-[#0B2559]"
                            }`}
                            aria-current={isActive ? "page" : undefined}
                          >
                            {item.href === LIVE_ROUTES.turnitinPortal && (
                              <FileCheck2
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  isActive
                                    ? "text-[#1D4ED8]"
                                    : "text-[#2447E5]"
                                }`}
                              />
                            )}
                            {isVerifiedContributor &&
                              item.href === "/mentor/kyc" && (
                                <BlueVerifiedTick size="sm" />
                              )}
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>

                    {/* MINIMALIST ACCOUNT CONTROL (EXACT POPOVER DESIGN + OPENS MODAL) */}
                    <div className="am-nav-actions relative">
                      <button
                        type="button"
                        aria-expanded={sessionMenuOpen}
                        aria-haspopup="menu"
                        title={
                          activeUsername
                            ? `@${activeUsername} · #${cleanCode}`
                            : `#${cleanCode}`
                        }
                        onClick={() => setSessionMenuOpen((prev) => !prev)}
                        className="inline-flex h-9 shrink-0 cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-full border border-[#12489B]/20 bg-[#F3F7FE] px-3 text-xs font-bold text-[#0B2559] transition-[background-color,border-color] duration-150 hover:border-[#12489B]/45 hover:bg-[#E8F1FE]"
                      >
                        <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#12489B]" />
                        <span className="max-w-[115px] truncate font-mono xl:max-w-none">
                          {activeUsername ? `@${activeUsername}` : `#${cleanCode}`}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          |
                        </span>
                        <span className="font-mono tabular-nums text-[#059669]">
                          {displayedBalance}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform duration-150 ${
                            sessionMenuOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {sessionMenuOpen && (
                        <div
                          role="menu"
                          className="am-popover-enter absolute right-0 top-full z-50 mt-2.5 w-[264px] origin-top-right overflow-hidden rounded-2xl border border-[#0B1528]/14 bg-white text-[#0B1528] shadow-[0_18px_42px_-12px_rgba(11,37,89,0.2)]"
                        >
                          <div className="border-b border-slate-100 bg-[#FAFBFD] px-4 py-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-full bg-[#E8F1FE] px-2 py-0.5 text-[10.5px] font-bold text-[#12489B]">
                                {memberBadgeLabelVi(currentUser)} · #{cleanCode}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#059669]">
                                <Wallet className="h-3.5 w-3.5" />
                                {displayedBalance}
                              </span>
                            </div>
                            {activeUsername && (
                              <div className="mt-1.5 font-mono text-xs font-bold text-[#06162D]">
                                @{activeUsername}
                              </div>
                            )}
                            <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                              {currentUser.email}
                            </div>
                          </div>

                          <div className="p-1.5">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => handleOpenModal("profile")}
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#06162D] transition-colors hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
                            >
                              <Settings className="h-4 w-4 shrink-0 text-slate-500" />
                              <span>Cài đặt tài khoản</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => handleOpenModal("withdraw")}
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#06162D] transition-colors hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
                            >
                              <Wallet className="h-4 w-4 shrink-0 text-slate-500" />
                              <span>Nạp &amp; Rút tiền</span>
                            </button>
                            {currentUser.role !== "ADMIN" && (
                              <Link
                                href="/mentor/kyc"
                                role="menuitem"
                                onClick={closeAllMenus}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#06162D] transition-colors hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
                              >
                                {isVerifiedContributor ? (
                                  <>
                                    <BlueVerifiedTick size="sm" />
                                    <span className="font-bold text-[#0B3B8C]">
                                      CTV đã xác thực
                                    </span>
                                  </>
                                ) : currentUser.mentorProfile?.verificationStatus === "PENDING" ? (
                                  <>
                                    <Award className="h-4 w-4 shrink-0 text-amber-600" />
                                    <span className="font-semibold text-amber-800">
                                      CTV · Đang chờ duyệt
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Award className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                                    <span>Đăng ký Cộng tác viên</span>
                                  </>
                                )}
                              </Link>
                            )}
                            <div className="my-1 border-t border-slate-100" />
                            <button
                              type="button"
                              role="menuitem"
                              disabled={loggingOut}
                              onClick={handleLogout}
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50"
                            >
                              <LogOut className="h-4 w-4 shrink-0" />
                              <span>
                                {loggingOut ? "Đang thoát..." : "Đăng xuất"}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                  )
                ) : (
                  <>
                    {/* PUBLIC HOMEPAGE NAV BAR (LOGGED OUT) */}
                    <div className="am-nav-menu-list">
                      {(["tinh-nang", "giai-phap"] as const).map((key) => {
                        const group = MEGA_MENU_GROUPS[key];
                        const isOpen = activeMega === key;
                        const groupRoutes = group.items.map((sub) => sub.href);
                        const isRouteInGroup =
                          pathname !== null && groupRoutes.includes(pathname);

                        return (
                          <button
                            key={key}
                            ref={(el) => {
                              triggerRefs.current[key] = el;
                            }}
                            type="button"
                            className={[
                              "am-nav-link-btn",
                              isOpen ? "is-open" : "",
                              isRouteInGroup ? "is-current" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            aria-expanded={isOpen}
                            aria-haspopup="true"
                            aria-controls={`am-mega-panel-${key}`}
                            onMouseEnter={() => openMega(key)}
                            onClick={() => toggleMega(key)}
                          >
                            <span>{group.label}</span>
                            <AmIcon
                              name="chevron-down"
                              cushion="none"
                              size={12}
                              className={[
                                "am-nav-chevron",
                                isOpen ? "is-open" : "",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                            />
                          </button>
                        );
                      })}

                      {NAV_LIVE_LINKS.map((liveItem) => {
                        const isActive =
                          pathname === liveItem.href ||
                          pathname === "/marketplace" ||
                          (pathname !== null &&
                            pathname.startsWith(`${liveItem.href}/`));
                        return (
                          <Link
                            key={liveItem.href}
                            href={liveItem.href}
                            className={[
                              "am-nav-link-btn",
                              isActive ? "is-current" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            aria-current={isActive ? "page" : undefined}
                            onMouseEnter={closeMegaImmediate}
                          >
                            <span>{liveItem.label}</span>
                          </Link>
                        );
                      })}

                      {(() => {
                        const key: MegaMenuKey = "ve-san";
                        const group = MEGA_MENU_GROUPS[key];
                        const isOpen = activeMega === key;
                        const groupRoutes = [
                          ...group.items.map((sub) => sub.href),
                          "/dieu-khoan",
                          "/rules",
                          "/terms",
                          "/privacy",
                        ];
                        const isRouteInGroup =
                          pathname !== null && groupRoutes.includes(pathname);
                        return (
                          <button
                            key={key}
                            ref={(el) => {
                              triggerRefs.current[key] = el;
                            }}
                            type="button"
                            className={[
                              "am-nav-link-btn",
                              isOpen ? "is-open" : "",
                              isRouteInGroup ? "is-current" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            aria-expanded={isOpen}
                            aria-haspopup="true"
                            aria-controls={`am-mega-panel-${key}`}
                            onMouseEnter={() => openMega(key)}
                            onClick={() => toggleMega(key)}
                          >
                            <span>{group.label}</span>
                            <AmIcon
                              name="chevron-down"
                              cushion="none"
                              size={12}
                              className={[
                                "am-nav-chevron",
                                isOpen ? "is-open" : "",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                            />
                          </button>
                        );
                      })()}

                      <Link
                        href={LIVE_ROUTES.turnitinPublic}
                        className={[
                          "am-nav-turnitin-btn ml-1",
                          pathname === LIVE_ROUTES.turnitinPublic
                            ? "is-current"
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        aria-current={
                          pathname === LIVE_ROUTES.turnitinPublic
                            ? "page"
                            : undefined
                        }
                        onMouseEnter={closeMegaImmediate}
                      >
                        <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Check Turnitin</span>
                      </Link>
                    </div>

                    <div className="am-nav-actions relative">
                      <Link
                        href={NAV_CTA_LINKS.login.href}
                        className="am-btn-ghost-blue"
                        onMouseEnter={closeMegaImmediate}
                      >
                        <span>{NAV_CTA_LINKS.login.label}</span>
                      </Link>

                      <Link
                        href={NAV_CTA_LINKS.postOrder.href}
                        className="am-btn-fill-blue"
                        onMouseEnter={closeMegaImmediate}
                      >
                        <span>{NAV_CTA_LINKS.postOrder.label}</span>
                        <AmIcon
                          name="arrow-right"
                          cushion="none"
                          size={13}
                          className="am-btn-arrow"
                        />
                      </Link>
                    </div>
                  </>
                )}
              </div>

              {/* MOBILE CONTROLS (< 960px) */}
              <div className="am-nav-mobile-controls gap-1.5">
                {(() => {
                  const mobileTurnitinHref =
                    currentUser && isSetupComplete
                      ? LIVE_ROUTES.turnitinPortal
                      : LIVE_ROUTES.turnitinPublic;
                  const mobileTurnitinActive = pathname === mobileTurnitinHref;
                  return (
                    <Link
                      href={mobileTurnitinHref}
                      onClick={closeAllMenus}
                      aria-current={mobileTurnitinActive ? "page" : undefined}
                      className={`hidden h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11.5px] font-bold transition-colors min-[385px]:inline-flex ${
                        mobileTurnitinActive
                          ? "border-[#1631AE] bg-[#2447E5] text-white"
                          : "border-[#2447E5]/30 bg-[#EEF3FF] text-[#1D4ED8] hover:bg-[#E2ECFE]"
                      }`}
                    >
                      <FileCheck2 className="h-3 w-3 shrink-0" />
                      <span>Turnitin</span>
                    </Link>
                  );
                })()}

                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => handleOpenModal("withdraw")}
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#12489B]/20 bg-[#F3F7FE] px-2.5 font-mono text-[11px] font-bold text-[#0B2559]"
                  >
                    <span className="max-w-[92px] truncate">
                      {activeUsername ? `@${activeUsername}` : `#${cleanCode}`}
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden text-slate-300 min-[460px]:inline"
                    >
                      |
                    </span>
                    <span className="hidden text-[#059669] tabular-nums min-[460px]:inline">
                      {displayedBalance}
                    </span>
                  </button>
                ) : (
                  <Link
                    href={NAV_CTA_LINKS.postOrder.href}
                    className="am-btn-fill-blue am-btn-fill-blue--compact"
                    onClick={closeAllMenus}
                  >
                    <span>{NAV_CTA_LINKS.postOrder.mobileLabel}</span>
                    <AmIcon
                      name="arrow-right"
                      cushion="none"
                      size={12}
                      className="am-btn-arrow"
                    />
                  </Link>
                )}

                <button
                  ref={burgerRef}
                  type="button"
                  className="am-nav-burger"
                  aria-expanded={mobileOpen}
                  aria-controls="am-mobile-drawer"
                  aria-label={
                    mobileOpen
                      ? "Đóng danh mục điều hướng"
                      : "Mở danh mục điều hướng"
                  }
                  onClick={() => {
                    closeMegaImmediate();
                    setSessionMenuOpen(false);
                    setMobileOpen((prev) => !prev);
                  }}
                >
                  <AmIcon
                    name={mobileOpen ? "close-x" : "menu-bars"}
                    cushion="none"
                    size={20}
                  />
                </button>
              </div>
            </nav>
          </div>

          {/* PUBLIC MEGA MENU BRIDGE (LOGGED OUT ONLY) */}
          {!currentUser && (
            <div
              className={["am-mega-bridge", currentMegaGroup ? "is-open" : ""]
                .filter(Boolean)
                .join(" ")}
              onMouseEnter={clearCloseTimer}
            >
              {currentMegaGroup && (
                <div
                  key={currentMegaGroup.key}
                  id={`am-mega-panel-${currentMegaGroup.key}`}
                  role="region"
                  aria-label={`Danh mục ${currentMegaGroup.label}`}
                  className="am-mega-panel animate-panel-swap"
                >
                  <div className="am-mega-grid">
                    {currentMegaGroup.items.map((subItem) => (
                      <Link
                        key={subItem.href}
                        href={subItem.href}
                        className={[
                          "am-mega-item",
                          pathname === subItem.href ? "is-current" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={closeAllMenus}
                      >
                        <AmIcon name={subItem.icon} cushion="md" size={20} />
                        <span className="am-mega-item__title">
                          {subItem.title}
                        </span>
                        <span className="am-mega-item__desc">
                          {subItem.description}
                        </span>
                      </Link>
                    ))}
                  </div>

                  <div className="am-mega-footer">
                    <span className="am-mega-footer__note">
                      {currentMegaGroup.footerNote}
                    </span>
                    <Link
                      href={currentMegaGroup.footerCta.href}
                      className="am-mega-footer__cta"
                      onClick={closeAllMenus}
                    >
                      <span>{currentMegaGroup.footerCta.label}</span>
                      <AmIcon
                        name="arrow-right"
                        cushion="none"
                        size={13}
                        className="am-btn-arrow"
                      />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MOBILE DRAWER (< 960px) */}
          <div
            id="am-mobile-drawer"
            className={["am-mobile-drawer", mobileOpen ? "is-open" : ""]
              .filter(Boolean)
              .join(" ")}
            hidden={!mobileOpen}
          >
            {currentUser ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-[#12489B]/18 bg-[#F3F7FE] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#12489B]">
                      {memberBadgeLabelVi(currentUser)} · #{cleanCode}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#059669]">
                      <Wallet className="h-3.5 w-3.5" />
                      {displayedBalance}
                    </span>
                  </div>
                  {activeUsername && (
                    <div className="mt-1.5 font-mono text-xs font-bold text-[#06162D]">
                      @{activeUsername}
                    </div>
                  )}
                  <div className="truncate font-mono text-[11px] text-slate-500">
                    {currentUser.email}
                  </div>
                </div>

                <div className="space-y-1">
                  {workspaceLinks.map((item) => {
                    const isActive = isWorkspaceNavActive(
                      pathname,
                      item.href,
                      item.matchExact
                    );
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => {
                          closeAllMenus();
                          if (!isActive) setPendingHref(item.href);
                        }}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                          isActive
                            ? "bg-[#EEF2FC] text-[#1D4ED8]"
                            : "text-[#06162D] hover:bg-[#F6F9FF]"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {item.href === LIVE_ROUTES.turnitinPortal && (
                            <FileCheck2 className="h-4 w-4 text-[#2447E5]" />
                          )}
                          {isVerifiedContributor &&
                            item.href === "/mentor/kyc" && (
                              <BlueVerifiedTick size="sm" />
                            )}
                          <span>
                            {isVerifiedContributor &&
                            item.href === "/mentor/kyc"
                              ? "CTV đã xác thực"
                              : item.label}
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-xs opacity-60">
                          &rarr;
                        </span>
                      </Link>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handleOpenModal("profile")}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-[#06162D] hover:bg-[#F6F9FF]"
                  >
                    <Settings className="h-4 w-4 text-slate-500" />
                    <span>Cài đặt tài khoản</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenModal("withdraw")}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-[#06162D] hover:bg-[#F6F9FF]"
                  >
                    <Wallet className="h-4 w-4 text-slate-500" />
                    <span>Nạp &amp; Rút tiền</span>
                  </button>
                </div>

                <div className="border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    disabled={loggingOut}
                    onClick={handleLogout}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="am-mob-direct"
                  style={{ borderTop: "none", paddingTop: 0 }}
                >
                  <Link
                    href={LIVE_ROUTES.turnitinPublic}
                    className="mb-1.5 flex items-center gap-2.5 rounded-xl border border-[#2447E5]/25 bg-[#EEF3FF] px-3 py-2.5 text-[#0B2559] transition-colors hover:bg-[#E2ECFE]"
                    onClick={closeAllMenus}
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2447E5] text-white">
                      <FileCheck2 className="h-4 w-4" />
                    </span>
                    <span className="am-mob-link__text">
                      <strong className="text-[#1D4ED8]">
                        Check Turnitin &amp; AI
                      </strong>
                      <small>Quét đạo văn nguồn mở &amp; AI miễn phí 250 từ</small>
                    </span>
                  </Link>
                  {NAV_LIVE_LINKS.map((direct) => (
                    <Link
                      key={direct.href}
                      href={direct.href}
                      className="am-mob-link"
                      onClick={closeAllMenus}
                    >
                      <AmIcon name={direct.icon} cushion="xs" size={14} />
                      <span className="am-mob-link__text">
                        <strong>{direct.label}</strong>
                      </span>
                    </Link>
                  ))}
                </div>

                {MEGA_MENU_ORDER.map((groupKey) => {
                  const group = MEGA_MENU_GROUPS[groupKey];
                  const isExpanded = mobileGroup === groupKey;
                  const panelId = `am-mob-acc-${groupKey}`;

                  return (
                    <div
                      key={groupKey}
                      className={["am-mob-acc", isExpanded ? "is-open" : ""]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <button
                        type="button"
                        className="am-mob-acc__trigger"
                        aria-expanded={isExpanded}
                        aria-controls={panelId}
                        onClick={() =>
                          setMobileGroup((prev) =>
                            prev === groupKey ? null : groupKey
                          )
                        }
                      >
                        <span>{group.mobileSummaryLabel}</span>
                        <AmIcon
                          name="chevron-down"
                          cushion="none"
                          size={14}
                          className={[
                            "am-nav-chevron",
                            isExpanded ? "is-open" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        />
                      </button>

                      <div
                        id={panelId}
                        className="am-mob-acc__list"
                        hidden={!isExpanded}
                      >
                        {group.items.map((subItem) => (
                          <Link
                            key={subItem.href}
                            href={subItem.href}
                            className="am-mob-link"
                            onClick={closeAllMenus}
                          >
                            <AmIcon
                              name={subItem.icon}
                              cushion="xs"
                              size={14}
                            />
                            <span className="am-mob-link__text">
                              <strong>{subItem.title}</strong>
                              <small>{subItem.description}</small>
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}

                <div className="am-mob-actions">
                  <Link
                    href={NAV_CTA_LINKS.login.href}
                    className="am-btn-ghost-blue am-mob-action-btn"
                    onClick={closeAllMenus}
                  >
                    <span>{NAV_CTA_LINKS.login.label}</span>
                    <AmIcon name="arrow-right" cushion="none" size={13} />
                  </Link>
                  <Link
                    href={NAV_CTA_LINKS.postOrder.href}
                    className="am-btn-fill-blue am-mob-action-btn"
                    onClick={closeAllMenus}
                  >
                    <span>{NAV_CTA_LINKS.postOrder.label}</span>
                    <AmIcon name="arrow-right" cushion="none" size={13} />
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* UNIFIED SETTINGS & WALLET MODAL WITH DIMMED BACKDROP + SAVE/DISCARD GUARDS */}
      {currentUser && isSetupComplete && (
        <AccountSettingsModal
          open={settingsModalOpen}
          initialTab={settingsModalTab}
          initialUser={currentUser}
          onClose={handleCloseSettingsModal}
          onUserUpdated={setCurrentUser}
        />
      )}
    </>
  );
}
