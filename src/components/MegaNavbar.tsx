"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AmIcon, AssignMartBrand } from "@/components/icons/AmIcon";
import {
  MEGA_MENU_GROUPS,
  MEGA_MENU_ORDER,
  type MegaMenuKey,
  NAV_CTA_LINKS,
  NAV_DIRECT_LINKS,
  NAV_LIVE_LINKS,
  PORTAL_LINKS,
} from "@/config/navigation";
import type { SessionUser } from "@/lib/auth";

const MEGA_CLOSE_DELAY_MS = 150;
const PROTECTED_PREFIXES = ["/admin", "/client", "/mentor", "/workspace"];

interface DemoPersonaOption {
  email: string;
  label: string;
  roleTag: string;
  description: string;
  redirectTo: string;
}

const DEMO_PERSONAS: readonly DemoPersonaOption[] = [
  {
    email: "client1@uniescrow.local",
    label: "Khách đặt bài (#K-1024)",
    roleTag: "Khách đặt bài",
    description: "Đăng bài mới, gửi tiền giữ hộ & xem bài làm",
    redirectTo: "/client",
  },
  {
    email: "mentor1@uniescrow.local",
    label: "Chuyên gia (#M-018)",
    roleTag: "Đã duyệt bằng",
    description: "TS. Kinh tế lượng • Nhận đơn & đặt cọc cam kết",
    redirectTo: "/mentor",
  },
  {
    email: "mentor3@uniescrow.local",
    label: "Người mới (#M-099)",
    roleTag: "Chờ duyệt hồ sơ",
    description: "Hồ sơ bằng Thạc sĩ đang chờ duyệt",
    redirectTo: "/mentor",
  },
  {
    email: "admin@uniescrow.local",
    label: "Quản trị viên (#M-001)",
    roleTag: "Quản trị",
    description: "Duyệt bài, duyệt bằng cấp & đối soát",
    redirectTo: "/admin",
  },
];

function formatVndClient(val: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.trunc(val))}đ`;
}

function stripLeadingHash(code: string): string {
  return code.replace(/^#+/, "");
}

function isProtectedPath(path: string | null): boolean {
  if (!path) return false;
  return PROTECTED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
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
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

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
    }
  }, [resolvedInitial]);

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if ("user" in data) {
        setCurrentUser(data.user ?? null);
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
    const isFirstMount = prevPathnameRef.current === null;
    prevPathnameRef.current = pathname;
    if (isFirstMount && resolvedInitial !== undefined) {
      return;
    }
    void fetchMe();
  }, [pathname, resolvedInitial, closeAllMenus, fetchMe]);

  useEffect(() => {
    const handleSync = () => {
      void fetchMe();
    };
    window.addEventListener("uniescrow:wallet-sync", handleSync);
    window.addEventListener("focus", handleSync);
    return () => {
      window.removeEventListener("uniescrow:wallet-sync", handleSync);
      window.removeEventListener("focus", handleSync);
    };
  }, [fetchMe]);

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
  }, [activeMega, mobileOpen, sessionMenuOpen, closeMegaImmediate, closeAllMenus]);

  async function handleDemoSwitch(persona: DemoPersonaOption) {
    setSwitchError(null);
    setSwitchingEmail(persona.email);
    try {
      const res = await fetch("/api/auth/demo-switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: persona.email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSwitchError(data.error || "Không thể chuyển đổi tài khoản dùng thử.");
        return;
      }
      if (data.user) {
        setCurrentUser(data.user);
      }
      closeAllMenus();
      window.location.assign(persona.redirectTo);
    } catch {
      setSwitchError("Lỗi kết nối tới máy chủ.");
    } finally {
      setSwitchingEmail(null);
    }
  }

  async function handleLogout() {
    setSwitchError(null);
    setSwitchingEmail("LOGOUT");
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setCurrentUser(null);
      closeAllMenus();
      if (isProtectedPath(pathname)) {
        window.location.assign("/");
      } else {
        window.location.reload();
      }
    } finally {
      setSwitchingEmail(null);
    }
  }

  const currentMegaGroup = activeMega ? MEGA_MENU_GROUPS[activeMega] : null;
  const cleanCode = currentUser ? stripLeadingHash(currentUser.publicCode) : "";
  const mentorUsername =
    currentUser?.mentorUsername ?? currentUser?.mentorProfile?.username ?? null;
  const isSettingsActive = pathname === "/settings";
  const ownPortal =
    currentUser && currentUser.role in PORTAL_LINKS
      ? PORTAL_LINKS[currentUser.role]
      : null;

  return (
    <header className="am-nav-sticky">
      <div
        ref={navShellRef}
        className={[
          "am-nav-shell",
          activeMega ? "has-open-mega" : "",
          mobileOpen ? "has-open-drawer" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onMouseEnter={clearCloseTimer}
        onMouseLeave={scheduleCloseMega}
      >
        <div className="am-nav-halo">
          <nav className="am-nav-bar gap-2" aria-label="Điều hướng chính AssignMart">
            <AssignMartBrand href="/" variant="light" />

            <div className="am-nav-right">
              <div className="am-nav-menu-list">
                {/* 2 Core Mega Dropdowns + 3 Direct Live App Links + Về sàn Mega */}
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
                    (liveItem.href === "/marketplace" && pathname === "/sanh-don") ||
                    (pathname !== null && pathname.startsWith(`${liveItem.href}/`));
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
                })()}
              </div>

              {/* Right Live Session / Auth + Demo Switcher */}
              <div className="am-nav-actions relative">
                {currentUser ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={sessionMenuOpen}
                      aria-haspopup="menu"
                      title={
                        mentorUsername
                          ? `@${mentorUsername} · #${cleanCode}`
                          : `#${cleanCode}`
                      }
                      onMouseEnter={closeMegaImmediate}
                      onClick={() => setSessionMenuOpen((prev) => !prev)}
                      className="inline-flex h-9 shrink-0 cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-full border border-[#12489B]/20 bg-[#F3F7FE] px-3 text-xs font-bold text-[#0B2559] transition-[background-color,border-color] duration-150 hover:border-[#12489B]/40 hover:bg-[#E8F1FE]"
                    >
                      <AmIcon name="user-check" cushion="none" size={14} className="shrink-0 text-[#12489B]" />
                      <span className="font-mono">#{cleanCode}</span>
                      {currentUser.role === "MENTOR" && mentorUsername && (
                        <span className="hidden rounded-full bg-white/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8] xl:inline">
                          @{mentorUsername}
                        </span>
                      )}
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[#059669]">
                        {formatVndClient(currentUser.availableBalance)}
                      </span>
                      <AmIcon
                        name="chevron-down"
                        cushion="none"
                        size={14}
                        className={`shrink-0 text-slate-500 transition-transform duration-150 ${
                          sessionMenuOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    <Link
                      href="/settings"
                      title="Cài đặt tài khoản & Rút tiền"
                      aria-label="Cài đặt tài khoản & Rút tiền"
                      aria-current={isSettingsActive ? "page" : undefined}
                      onMouseEnter={closeMegaImmediate}
                      onClick={closeAllMenus}
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,color] duration-150 ${
                        isSettingsActive
                          ? "border-[#1D4ED8] bg-[#E8F1FE] text-[#1D4ED8]"
                          : "border-[#12489B]/20 bg-white text-[#0F172A] hover:border-[#1D4ED8]/45 hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
                      }`}
                    >
                      <AmIcon name="settings-gear" cushion="none" size={16} className="shrink-0" />
                    </Link>

                    <Link
                      href={NAV_CTA_LINKS.postOrder.href}
                      className="am-btn-fill-blue"
                      onMouseEnter={closeMegaImmediate}
                    >
                      <span>{NAV_CTA_LINKS.postOrder.mobileLabel}</span>
                      <AmIcon
                        name="arrow-right"
                        cushion="none"
                        size={13}
                        className="am-btn-arrow"
                      />
                    </Link>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-expanded={sessionMenuOpen}
                      aria-haspopup="menu"
                      onMouseEnter={closeMegaImmediate}
                      onClick={() => setSessionMenuOpen((prev) => !prev)}
                      className="inline-flex h-9 shrink-0 cursor-pointer select-none items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#0B2559] transition-[background-color,border-color] duration-150 hover:border-[#12489B]/35 hover:bg-[#F3F7FE]"
                    >
                      <span>Dùng thử</span>
                      <AmIcon
                        name="chevron-down"
                        cushion="none"
                        size={12}
                        className={`shrink-0 text-slate-500 transition-transform duration-150 ${
                          sessionMenuOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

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
                  </>
                )}

                {/* V4 Session & Demo Switcher Popover */}
                {sessionMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-2.5 w-[336px] origin-top-right overflow-hidden rounded-2xl border border-[#0B1528]/14 bg-white text-[#0B1528] shadow-[0_18px_42px_-12px_rgba(11,37,89,0.2)]"
                  >
                    <div className="border-b border-slate-100 bg-[#FAFBFD] px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-[#0B2559]">
                            {currentUser ? currentUser.displayAlias : "Dùng thử vai trò nhanh"}
                          </span>
                          {mentorUsername && (
                            <span className="shrink-0 rounded-full border border-[#12489B]/15 bg-[#F3F7FE] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
                              @{mentorUsername}
                            </span>
                          )}
                        </div>
                        {currentUser && (
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#059669]">
                            <AmIcon name="wallet-vault" cushion="none" size={14} />
                            {formatVndClient(currentUser.availableBalance)}
                          </span>
                        )}
                      </div>

                      {ownPortal && (
                        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                          <Link
                            href={ownPortal.href}
                            onClick={closeAllMenus}
                            className="flex items-center justify-between rounded-xl bg-[#12489B] px-3 py-2 text-xs font-bold text-white transition-colors duration-150 hover:bg-[#0B2559]"
                          >
                            <span className="truncate">Vào {ownPortal.label}</span>
                            <span aria-hidden="true">&rarr;</span>
                          </Link>
                          <Link
                            href="/settings?tab=withdraw"
                            onClick={closeAllMenus}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#12489B]/20 bg-white px-2.5 py-2 text-xs font-bold text-[#0F172A] transition-colors duration-150 hover:border-[#1D4ED8]/45 hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
                          >
                            <AmIcon name="settings-gear" cushion="none" size={14} className="shrink-0" />
                            <span>Cài đặt &amp; Rút tiền</span>
                          </Link>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1 border-b border-slate-100 bg-[#F3F7FE]/70 p-2 text-center">
                      <Link
                        href={PORTAL_LINKS.CLIENT.href}
                        onClick={closeAllMenus}
                        className="rounded-lg bg-white px-2 py-1.5 text-[11px] font-semibold text-[#0B2559] transition-colors hover:bg-[#E8F1FE]"
                      >
                        Khách đặt bài
                      </Link>
                      <Link
                        href={PORTAL_LINKS.MENTOR.href}
                        onClick={closeAllMenus}
                        className="rounded-lg bg-white px-2 py-1.5 text-[11px] font-semibold text-[#0B2559] transition-colors hover:bg-[#E8F1FE]"
                      >
                        Chuyên gia
                      </Link>
                      <Link
                        href={PORTAL_LINKS.ADMIN.href}
                        onClick={closeAllMenus}
                        className="rounded-lg bg-white px-2 py-1.5 text-[11px] font-semibold text-[#0B2559] transition-colors hover:bg-[#E8F1FE]"
                      >
                        Quản trị
                      </Link>
                    </div>

                    {switchError && (
                      <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
                        {switchError}
                      </div>
                    )}

                    <div className="divide-y divide-slate-100 p-1.5">
                      {DEMO_PERSONAS.map((persona) => {
                        const isCurrent =
                          currentUser?.email.toLowerCase() ===
                          persona.email.toLowerCase();
                        const isLoading = switchingEmail === persona.email;
                        return (
                          <button
                            key={persona.email}
                            type="button"
                            role="menuitem"
                            aria-label={`${persona.label} (${persona.email})`}
                            disabled={Boolean(switchingEmail)}
                            onClick={() => handleDemoSwitch(persona)}
                            className={`flex w-full cursor-pointer select-none items-start justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors duration-150 ${
                              isCurrent
                                ? "bg-[#E8F1FE]/80 text-[#0B2559]"
                                : "hover:bg-[#FAFBFD]"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-[#0B1528]">
                                  {persona.label}
                                </span>
                                <span className="rounded-full bg-[#F3F7FE] px-2 py-0.5 text-[10px] font-semibold text-[#12489B]">
                                  {persona.roleTag}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                {persona.description}
                              </div>
                            </div>
                            <span className="shrink-0 pt-0.5">
                              {isLoading ? (
                                <span className="font-mono text-[11px] text-slate-400">
                                  ...
                                </span>
                              ) : isCurrent ? (
                                <AmIcon name="check-mark" cushion="none" size={16} className="text-[#12489B]" />
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-[#FAFBFD] px-4 py-2.5">
                      <Link
                        href="/login"
                        onClick={closeAllMenus}
                        className="text-xs font-semibold text-[#12489B] hover:underline"
                      >
                        Đăng nhập / Tạo tài khoản &rarr;
                      </Link>
                      {currentUser && (
                        <button
                          type="button"
                          disabled={Boolean(switchingEmail)}
                          onClick={handleLogout}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                        >
                          <AmIcon name="logout-exit" cushion="none" size={12} />
                          <span>Thoát</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Controls (< 960px) */}
            <div className="am-nav-mobile-controls gap-1.5">
              {currentUser ? (
                <>
                  <Link
                    href={ownPortal?.href ?? "/client"}
                    className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#12489B]/20 bg-[#F3F7FE] px-2 font-mono text-[11px] font-bold text-[#0B2559] min-[480px]:px-2.5"
                    onClick={closeAllMenus}
                  >
                    <span>#{cleanCode}</span>
                    <span
                      aria-hidden="true"
                      className="hidden text-slate-400 min-[480px]:inline"
                    >
                      ·
                    </span>
                    <span className="hidden text-[#059669] tabular-nums min-[480px]:inline">
                      {formatVndClient(currentUser.availableBalance)}
                    </span>
                  </Link>
                  <Link
                    href="/settings"
                    title="Cài đặt tài khoản & Rút tiền"
                    aria-label="Cài đặt tài khoản & Rút tiền"
                    aria-current={isSettingsActive ? "page" : undefined}
                    onClick={closeAllMenus}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,color] duration-150 ${
                      isSettingsActive
                        ? "border-[#1D4ED8] bg-[#E8F1FE] text-[#1D4ED8]"
                        : "border-[#12489B]/20 bg-white text-[#0F172A] hover:border-[#1D4ED8]/45 hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
                    }`}
                  >
                    <AmIcon name="settings-gear" cushion="none" size={14} className="shrink-0" />
                  </Link>
                </>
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

        {/* Mega Menu Bridge */}
        <div
          className={["am-mega-bridge", currentMegaGroup ? "is-open" : ""]
            .filter(Boolean)
            .join(" ")}
          onMouseEnter={clearCloseTimer}
        >
          {currentMegaGroup && (
            <div
              id={`am-mega-panel-${currentMegaGroup.key}`}
              role="region"
              aria-label={`Danh mục ${currentMegaGroup.label}`}
              className="am-mega-panel"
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
                    <span className="am-mega-item__title">{subItem.title}</span>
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

        {/* Mobile Drawer (< 960px, includes live links + portals + demo switcher) */}
        <div
          id="am-mobile-drawer"
          className={["am-mobile-drawer", mobileOpen ? "is-open" : ""]
            .filter(Boolean)
            .join(" ")}
          hidden={!mobileOpen}
        >
          {currentUser && (
            <div className="mb-2.5 space-y-2 rounded-xl border border-[#12489B]/18 bg-[#F3F7FE] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-[#0B2559]">
                      {currentUser.displayAlias} (#{cleanCode})
                    </span>
                    {mentorUsername && (
                      <span className="rounded-full border border-[#12489B]/15 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
                        @{mentorUsername}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#059669]">
                    <AmIcon name="wallet-vault" cushion="none" size={14} className="shrink-0" />
                    <span>{formatVndClient(currentUser.availableBalance)}</span>
                  </div>
                </div>
                {ownPortal && (
                  <Link
                    href={ownPortal.href}
                    onClick={closeAllMenus}
                    className="shrink-0 rounded-lg bg-[#12489B] px-2.5 py-1.5 text-[11px] font-bold text-white"
                  >
                    Vào trang riêng
                  </Link>
                )}
              </div>

              <Link
                href="/settings?tab=withdraw"
                title="Cài đặt tài khoản & Rút tiền"
                aria-label="Cài đặt tài khoản & Rút tiền"
                onClick={closeAllMenus}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#12489B]/25 bg-white px-3 py-2 text-xs font-bold text-[#0F172A] transition-colors duration-150 hover:border-[#1D4ED8] hover:bg-[#E8F1FE] hover:text-[#1D4ED8]"
              >
                <AmIcon name="settings-gear" cushion="none" size={14} className="shrink-0" />
                <span>Cài đặt &amp; Rút tiền</span>
              </Link>
            </div>
          )}

          {/* Live App Direct Links + Role Portals */}
          <div className="am-mob-direct" style={{ borderTop: "none", paddingTop: 0 }}>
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

          <div className="my-2 grid grid-cols-3 gap-1.5 rounded-xl bg-[#F3F7FE] p-2">
            <Link
              href={PORTAL_LINKS.CLIENT.href}
              onClick={closeAllMenus}
              className="rounded-lg bg-white px-2 py-2 text-center text-xs font-bold text-[#0B2559]"
            >
              Khách đặt bài
            </Link>
            <Link
              href={PORTAL_LINKS.MENTOR.href}
              onClick={closeAllMenus}
              className="rounded-lg bg-white px-2 py-2 text-center text-xs font-bold text-[#0B2559]"
            >
              Chuyên gia
            </Link>
            <Link
              href={PORTAL_LINKS.ADMIN.href}
              onClick={closeAllMenus}
              className="rounded-lg bg-white px-2 py-2 text-center text-xs font-bold text-[#0B2559]"
            >
              Quản trị
            </Link>
          </div>

          {/* Mobile Demo Persona Quick-Switch */}
          <div className="mb-2 rounded-xl border border-slate-200 bg-[#FAFBFD] p-2.5">
            <div className="mb-1.5 text-[11px] font-bold text-[#0B2559]">
              Dùng thử nhanh theo vai trò
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {DEMO_PERSONAS.map((persona) => {
                const isCurrent =
                  currentUser?.email.toLowerCase() ===
                  persona.email.toLowerCase();
                return (
                  <button
                    key={persona.email}
                    type="button"
                    disabled={Boolean(switchingEmail)}
                    onClick={() => handleDemoSwitch(persona)}
                    className={`cursor-pointer rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                      isCurrent
                        ? "border-[#12489B] bg-[#E8F1FE] text-[#0B2559]"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {persona.label}
                  </button>
                );
              })}
            </div>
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
                      <AmIcon name={subItem.icon} cushion="xs" size={14} />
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

          <div className="am-mob-direct">
            {NAV_DIRECT_LINKS.map((direct) => (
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

          <div className="am-mob-actions">
            {currentUser ? (
              <button
                type="button"
                disabled={Boolean(switchingEmail)}
                onClick={handleLogout}
                className="am-btn-ghost-blue am-mob-action-btn cursor-pointer"
              >
                <span>Đăng xuất (#{cleanCode})</span>
              </button>
            ) : (
              <Link
                href={NAV_CTA_LINKS.login.href}
                className="am-btn-ghost-blue am-mob-action-btn"
                onClick={closeAllMenus}
              >
                <span>{NAV_CTA_LINKS.login.label}</span>
                <AmIcon name="arrow-right" cushion="none" size={13} />
              </Link>
            )}
            <Link
              href={NAV_CTA_LINKS.postOrder.href}
              className="am-btn-fill-blue am-mob-action-btn"
              onClick={closeAllMenus}
            >
              <span>{NAV_CTA_LINKS.postOrder.label}</span>
              <AmIcon name="arrow-right" cushion="none" size={13} />
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
