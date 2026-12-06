"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  LogOut,
  Settings,
  UserCheck,
  Wallet,
} from "lucide-react";
import { AmIcon, AssignMartBrand } from "@/components/icons/AmIcon";
import {
  MEGA_MENU_GROUPS,
  MEGA_MENU_ORDER,
  type MegaMenuKey,
  NAV_CTA_LINKS,
  NAV_LIVE_LINKS,
  PORTAL_LINKS,
  WORKSPACE_NAV_BY_ROLE,
} from "@/config/navigation";
import type { SessionUser } from "@/lib/auth";

const MEGA_CLOSE_DELAY_MS = 150;

function formatVndClient(val: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.trunc(val))}đ`;
}

function stripLeadingHash(code: string): string {
  return code.replace(/^#+/, "");
}

function roleLabelVi(role: SessionUser["role"]): string {
  if (role === "ADMIN") return "Quản trị viên";
  if (role === "MENTOR") return "Cộng tác viên";
  return "Khách hàng";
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
  }, [
    activeMega,
    mobileOpen,
    sessionMenuOpen,
    closeMegaImmediate,
    closeAllMenus,
  ]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setCurrentUser(null);
      closeAllMenus();
      window.location.assign("/");
    } finally {
      setLoggingOut(false);
    }
  }

  const currentMegaGroup =
    !currentUser && activeMega ? MEGA_MENU_GROUPS[activeMega] : null;
  const cleanCode = currentUser ? stripLeadingHash(currentUser.publicCode) : "";
  const activeUsername =
    currentUser?.username ??
    currentUser?.mentorUsername ??
    currentUser?.mentorProfile?.username ??
    null;
  const ownPortal =
    currentUser && currentUser.role in PORTAL_LINKS
      ? PORTAL_LINKS[currentUser.role]
      : null;
  const workspaceLinks = currentUser
    ? WORKSPACE_NAV_BY_ROLE[currentUser.role]
    : [];

  return (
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
        <div className="am-nav-halo">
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
                <>
                  {/* DEDICATED WORKSPACE NAV BAR (LOGGED IN) */}
                  <div className="am-nav-menu-list">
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
                          className={[
                            "am-nav-link-btn font-semibold",
                            isActive ? "is-current" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          aria-current={isActive ? "page" : undefined}
                        >
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>

                  {/* MINIMALIST SINGLE ACCOUNT CONTROL */}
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
                      <span className="font-mono">
                        {activeUsername ? `@${activeUsername}` : `#${cleanCode}`}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        |
                      </span>
                      <span className="font-mono tabular-nums text-[#059669]">
                        {formatVndClient(currentUser.availableBalance)}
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
                              {roleLabelVi(currentUser.role)} · #{cleanCode}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#059669]">
                              <Wallet className="h-3.5 w-3.5" />
                              {formatVndClient(currentUser.availableBalance)}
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
                          <Link
                            href="/settings?tab=profile"
                            role="menuitem"
                            onClick={closeAllMenus}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#06162D] transition-colors hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
                          >
                            <Settings className="h-4 w-4 shrink-0 text-slate-500" />
                            <span>Cài đặt tài khoản</span>
                          </Link>
                          <Link
                            href="/settings?tab=withdraw"
                            role="menuitem"
                            onClick={closeAllMenus}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#06162D] transition-colors hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
                          >
                            <Wallet className="h-4 w-4 shrink-0 text-slate-500" />
                            <span>Nạp &amp; Rút tiền</span>
                          </Link>
                          <div className="my-1 border-t border-slate-100" />
                          <button
                            type="button"
                            role="menuitem"
                            disabled={loggingOut}
                            onClick={handleLogout}
                            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50"
                          >
                            <LogOut className="h-4 w-4 shrink-0" />
                            <span>{loggingOut ? "Đang thoát..." : "Đăng xuất"}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* PUBLIC HOMEPAGE NAV BAR (LOGGED OUT): ONLY Tính năng, Giải pháp, Sảnh đơn, Về sàn */}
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
              {currentUser ? (
                <Link
                  href="/settings?tab=withdraw"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#12489B]/20 bg-[#F3F7FE] px-2.5 font-mono text-[11px] font-bold text-[#0B2559]"
                  onClick={closeAllMenus}
                >
                  <span>
                    {activeUsername ? `@${activeUsername}` : `#${cleanCode}`}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    |
                  </span>
                  <span className="text-[#059669] tabular-nums">
                    {formatVndClient(currentUser.availableBalance)}
                  </span>
                </Link>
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
                    {roleLabelVi(currentUser.role)} · #{cleanCode}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#059669]">
                    <Wallet className="h-3.5 w-3.5" />
                    {formatVndClient(currentUser.availableBalance)}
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
                      onClick={closeAllMenus}
                      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                        isActive
                          ? "bg-[#EEF2FC] text-[#1D4ED8]"
                          : "text-[#06162D] hover:bg-[#F6F9FF]"
                      }`}
                    >
                      <span>{item.label}</span>
                      <span aria-hidden="true" className="text-xs opacity-60">
                        &rarr;
                      </span>
                    </Link>
                  );
                })}
                <Link
                  href="/settings?tab=profile"
                  onClick={closeAllMenus}
                  className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#06162D] hover:bg-[#F6F9FF]"
                >
                  <Settings className="h-4 w-4 text-slate-500" />
                  <span>Cài đặt tài khoản</span>
                </Link>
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
  );
}
