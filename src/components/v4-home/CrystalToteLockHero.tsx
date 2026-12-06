"use client";

import { useEffect, useRef, useState } from "react";
import { useLiveMetrics } from "@/components/LiveMetricsProvider";
import {
  DEFAULT_SSR_LIVE_STATE,
  LIVE_ORDERS_MAX,
  LIVE_ORDERS_MIN,
} from "@/lib/live-metrics";
import { FiveStarsSvg, V4Icon } from "./v4-icons";

export interface DocPlacement {
  opacity: string;
  transform: string;
}

export interface RewardChipFrame {
  opacity: string;
  transform: string;
}

export interface Case1MorphFrame {
  bodyD: string;
  rimD: string;
  toteOpacity: string;
  shackleOpacity: string;
  shackleD: string;
  shackleTransform: string;
  rippleR: string;
  rippleOpacity: string;
  bar1Width: string;
  bar2Width: string;
  docs: [DocPlacement, DocPlacement, DocPlacement];
  rewards: [
    RewardChipFrame,
    RewardChipFrame,
    RewardChipFrame,
    RewardChipFrame,
    RewardChipFrame,
  ];
}

const REWARD_TARGETS = [
  { dx: 0, dy: -142, delay: 0.0 },
  { dx: -152, dy: -108, delay: 0.05 },
  { dx: 152, dy: -108, delay: 0.09 },
  { dx: -164, dy: -38, delay: 0.13 },
  { dx: 164, dy: -38, delay: 0.16 },
] as const;

export const REDUCED_MOTION_OPEN_P = 0.74;

function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function easeInOut(raw: number): number {
  const u = clamp(raw, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function easeOutQuint(raw: number): number {
  const u = clamp(raw, 0, 1);
  return 1 - Math.pow(1 - u, 5);
}

function easeOutBack(raw: number): number {
  const u = clamp(raw, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

/**
 * Ham toan hoc dung hinh muot cho Than Gio <-> Than Khoa (rx=34 khi m=1).
 */
export function vesselPath(
  cx: number,
  rawYTop: number,
  rawYBot: number,
  rawHwTop: number,
  rawHwBot: number,
  rawRTop: number,
  rawRBot: number,
  lipDip: number,
  ins = 0
): string {
  const yTop = rawYTop + ins;
  const yBot = rawYBot - ins;
  const hwTop = rawHwTop - ins;
  const hwBot = rawHwBot - ins;
  const rTop = Math.max(4, rawRTop - ins);
  const rBot = Math.max(4, rawRBot - ins);
  const sl = (hwTop - hwBot) * 0.1;

  return [
    "M",
    (cx - hwTop + rTop).toFixed(1),
    yTop.toFixed(1),
    "Q",
    cx.toFixed(1),
    (yTop + lipDip).toFixed(1),
    (cx + hwTop - rTop).toFixed(1),
    yTop.toFixed(1),
    "Q",
    (cx + hwTop).toFixed(1),
    yTop.toFixed(1),
    (cx + hwTop - sl).toFixed(1),
    (yTop + rTop).toFixed(1),
    "L",
    (cx + hwBot).toFixed(1),
    (yBot - rBot).toFixed(1),
    "Q",
    (cx + hwBot).toFixed(1),
    yBot.toFixed(1),
    (cx + hwBot - rBot).toFixed(1),
    yBot.toFixed(1),
    "L",
    (cx - hwBot + rBot).toFixed(1),
    yBot.toFixed(1),
    "Q",
    (cx - hwBot).toFixed(1),
    yBot.toFixed(1),
    (cx - hwBot).toFixed(1),
    (yBot - rBot).toFixed(1),
    "L",
    (cx - hwTop + sl).toFixed(1),
    (yTop + rTop).toFixed(1),
    "Q",
    (cx - hwTop).toFixed(1),
    yTop.toFixed(1),
    (cx - hwTop + rTop).toFixed(1),
    yTop.toFixed(1),
    "Z",
  ].join(" ");
}

function computeDocPlacement(
  u: number,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  rot: number
): DocPlacement {
  if (u <= 0.01 || u >= 0.99) {
    return { opacity: "0", transform: "translate(280,222) scale(0.85)" };
  }
  const eu = easeInOut(u);
  const x = lerp(sx, ex, eu);
  const y = lerp(sy, ey, eu);
  const op =
    u < 0.16
      ? u / 0.16
      : y > 182
        ? 0.42 * clamp(1 - (u - 0.72) / 0.28, 0, 1)
        : 1;

  return {
    opacity: op.toFixed(2),
    transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${lerp(
      rot,
      0,
      eu
    ).toFixed(1)}) scale(${lerp(0.92, 0.85, eu).toFixed(2)})`,
  };
}

/**
 * Tinh toan tron ven 1 khung hinh TH 01 (Pha Le Dai Phun Dung) tai tien do p thuoc [0, 1].
 * - Nhip 1 (0.00 -> 0.38): Gio mua sam don 3 to tai lieu
 * - Nhip 2 (0.38 -> 0.57): Khep thanh O khoa rx=34, gong khoa 9.5px sap chot kem song to
 * - Nhip 3 (0.57 -> 0.89): Nhac cao 20px, nghieng -11 do, bung vom cung 5 the su
 */
export function computeCase1Frame(
  rawP: number,
  nowMs = 0,
  spreadFactor = 1
): Case1MorphFrame {
  const p = ((rawP % 1) + 1) % 1;

  const m =
    p < 0.38
      ? 0
      : p < 0.48
        ? easeInOut((p - 0.38) / 0.1)
        : p < 0.89
          ? 1
          : 1 - easeInOut((p - 0.89) / 0.11);

  const openA =
    p < 0.57
      ? 0
      : p < 0.89
        ? p < 0.64
          ? easeOutBack((p - 0.57) / 0.07)
          : 1
        : 1 - easeInOut((p - 0.89) / 0.11);

  const docP = p < 0.38 ? p / 0.38 : 1;
  const rwP = p >= 0.57 && p < 0.89 ? (p - 0.57) / 0.32 : 0;

  const bodyD = vesselPath(
    280,
    lerp(180, 174, m),
    lerp(324, 326, m),
    lerp(94, 81, m),
    lerp(75, 81, m),
    lerp(12, 34, m),
    lerp(24, 34, m),
    lerp(6.5, 0, m),
    0
  );

  const rimD = vesselPath(
    280,
    lerp(180, 174, m),
    lerp(324, 326, m),
    lerp(94, 81, m),
    lerp(75, 81, m),
    lerp(12, 34, m),
    lerp(24, 34, m),
    lerp(6.5, 0, m),
    1.5
  );

  const tv = clamp(1 - m * 1.35, 0, 1);
  const shOpacity = clamp((m - 0.25) / 0.75, 0, 1);

  const rLeg = lerp(184, 162, clamp(openA, 0, 1));
  const clampedOpen = clamp(openA, 0, 1.15);
  const shackleD = `M 238 194 L 238 134 A 42 42 0 0 1 322 134 L 322 ${rLeg.toFixed(1)}`;
  const shackleTransform = `translate(0,${(-20 * clampedOpen).toFixed(1)}) rotate(${(-11 * clampedOpen).toFixed(1)} 238 174)`;

  let rippleR = 76;
  let rippleOpacity = 0;
  if (p >= 0.43 && p < 0.57) {
    const ripU = (p - 0.43) / 0.14;
    rippleR = lerp(76, 138, easeOutQuint(ripU));
    rippleOpacity = 0.36 * (1 - ripU);
  }

  const docs: [DocPlacement, DocPlacement, DocPlacement] =
    p < 0.42
      ? [
          computeDocPlacement((docP - 0.0) / 0.58, 168, 34, 266, 222, -12),
          computeDocPlacement((docP - 0.18) / 0.58, 280, 20, 280, 226, 3),
          computeDocPlacement((docP - 0.36) / 0.58, 392, 36, 294, 222, 12),
        ]
      : [
          { opacity: "0", transform: "translate(266,222) scale(0.85)" },
          { opacity: "0", transform: "translate(280,226) scale(0.85)" },
          { opacity: "0", transform: "translate(294,222) scale(0.85)" },
        ];

  const fillW = p < 0.38 ? clamp(0.28 + docP * 0.72, 0.28, 1) : 1;

  const rewards = REWARD_TARGETS.map((it, i) => {
    if (rwP <= 0.01) {
      return {
        opacity: "0",
        transform: "translate(-50%, -50%) scale(0.60)",
      };
    }
    const u = clamp((rwP - it.delay) / (0.6 - it.delay), 0, 1);
    const fade = rwP > 0.8 ? clamp(1 - (rwP - 0.8) / 0.2, 0, 1) : 1;
    const fly = easeOutQuint(u);
    const bob = nowMs > 0 ? Math.sin(nowMs / 460 + i * 1.2) * 2.4 * u : 0;
    const scaleTarget = spreadFactor <= 0.5 ? 0.74 : spreadFactor < 1 ? 0.86 : 1;

    return {
      opacity: (clamp(u * 2.4, 0, 1) * fade).toFixed(2),
      transform: `translate(calc(-50% + ${(it.dx * spreadFactor * fly).toFixed(1)}px), calc(-50% + ${(it.dy * fly + bob - 8).toFixed(1)}px)) scale(${lerp(0.6, scaleTarget, fly).toFixed(2)})`,
    };
  }) as Case1MorphFrame["rewards"];

  return {
    bodyD,
    rimD,
    toteOpacity: tv.toFixed(2),
    shackleOpacity: shOpacity.toFixed(2),
    shackleD,
    shackleTransform,
    rippleR: rippleR.toFixed(1),
    rippleOpacity: rippleOpacity.toFixed(2),
    bar1Width: (96 * fillW).toFixed(1),
    bar2Width: (70 * fillW).toFixed(1),
    docs,
    rewards,
  };
}

function useSafeActiveOrders(): number {
  let providerCount: number | null = null;
  try {
    providerCount = useLiveMetrics().state.activeOrders;
  } catch {
    providerCount = null;
  }

  const [randomCount, setRandomCount] = useState<number>(
    DEFAULT_SSR_LIVE_STATE.activeOrders
  );

  useEffect(() => {
    if (providerCount !== null) return;
    const initial =
      Math.floor(Math.random() * (LIVE_ORDERS_MAX - LIVE_ORDERS_MIN + 1)) +
      LIVE_ORDERS_MIN;
    setRandomCount(initial);

    const timer = window.setInterval(() => {
      setRandomCount((prev) => {
        const delta = Math.random() < 0.5 ? -1 : 1;
        const next = prev + delta;
        if (next < LIVE_ORDERS_MIN) return LIVE_ORDERS_MIN + 1;
        if (next > LIVE_ORDERS_MAX) return LIVE_ORDERS_MAX - 1;
        return next;
      });
    }, 9000);

    return () => window.clearInterval(timer);
  }, [providerCount]);

  return providerCount ?? randomCount;
}

export function CrystalToteLockHero() {
  const activeOrders = useSafeActiveOrders();

  const stageRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<SVGPathElement | null>(null);
  const rimRef = useRef<SVGPathElement | null>(null);
  const rearStrapRef = useRef<SVGPathElement | null>(null);
  const mouthRef = useRef<SVGEllipseElement | null>(null);
  const frontStrapRef = useRef<SVGGElement | null>(null);
  const shackleGrpRef = useRef<SVGGElement | null>(null);
  const shackleRef = useRef<SVGPathElement | null>(null);
  const rippleRef = useRef<SVGCircleElement | null>(null);
  const bar1Ref = useRef<SVGRectElement | null>(null);
  const bar2Ref = useRef<SVGRectElement | null>(null);
  const doc1Ref = useRef<SVGGElement | null>(null);
  const doc2Ref = useRef<SVGGElement | null>(null);
  const doc3Ref = useRef<SVGGElement | null>(null);
  const rw1Ref = useRef<HTMLDivElement | null>(null);
  const rw2Ref = useRef<HTMLDivElement | null>(null);
  const rw3Ref = useRef<HTMLDivElement | null>(null);
  const rw4Ref = useRef<HTMLDivElement | null>(null);
  const rw5Ref = useRef<HTMLDivElement | null>(null);

  const initialFrame = computeCase1Frame(REDUCED_MOTION_OPEN_P, 0, 1);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) {
      return;
    }

    const applyFrameToDom = (frame: Case1MorphFrame) => {
      bodyRef.current?.setAttribute("d", frame.bodyD);
      rimRef.current?.setAttribute("d", frame.rimD);
      rearStrapRef.current?.setAttribute("opacity", frame.toteOpacity);
      mouthRef.current?.setAttribute("opacity", frame.toteOpacity);
      frontStrapRef.current?.setAttribute("opacity", frame.toteOpacity);
      shackleGrpRef.current?.setAttribute("opacity", frame.shackleOpacity);
      shackleRef.current?.setAttribute("d", frame.shackleD);
      shackleGrpRef.current?.setAttribute("transform", frame.shackleTransform);
      rippleRef.current?.setAttribute("r", frame.rippleR);
      rippleRef.current?.setAttribute("opacity", frame.rippleOpacity);
      bar1Ref.current?.setAttribute("width", frame.bar1Width);
      bar2Ref.current?.setAttribute("width", frame.bar2Width);

      const docRefs = [doc1Ref.current, doc2Ref.current, doc3Ref.current];
      docRefs.forEach((el, idx) => {
        if (!el) {
          return;
        }
        el.setAttribute("opacity", frame.docs[idx].opacity);
        el.setAttribute("transform", frame.docs[idx].transform);
      });

      const rwRefs = [
        rw1Ref.current,
        rw2Ref.current,
        rw3Ref.current,
        rw4Ref.current,
        rw5Ref.current,
      ];
      rwRefs.forEach((el, idx) => {
        if (!el) {
          return;
        }
        el.style.opacity = frame.rewards[idx].opacity;
        el.style.transform = frame.rewards[idx].transform;
      });
    };

    const getSpreadFactor = () => {
      if (typeof window === "undefined") {
        return 1;
      }
      if (window.innerWidth < 480) {
        return 0.46;
      }
      return window.innerWidth < 560 ? 0.56 : 1;
    };

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let prefersReduced = motionQuery.matches;
    let inViewport = true;
    let rafId: number | null = null;
    const t0 = performance.now();

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const renderStatic = () => {
      applyFrameToDom(
        computeCase1Frame(REDUCED_MOTION_OPEN_P, 0, getSpreadFactor())
      );
    };

    const tick = (now: number) => {
      if (prefersReduced || !inViewport) {
        rafId = null;
        return;
      }

      const p = ((now - t0) % 8000) / 8000;
      applyFrameToDom(computeCase1Frame(p, now, getSpreadFactor()));
      rafId = requestAnimationFrame(tick);
    };

    const syncPlayback = () => {
      stopLoop();
      if (prefersReduced) {
        renderStatic();
        return;
      }
      if (inViewport) {
        rafId = requestAnimationFrame(tick);
      }
    };

    let observer: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) {
            return;
          }
          inViewport = entry.isIntersecting;
          syncPlayback();
        },
        { threshold: 0.05 }
      );
      observer.observe(stageEl);
    }

    const handleMotionChange = (event: MediaQueryListEvent) => {
      prefersReduced = event.matches;
      syncPlayback();
    };

    const handleResize = () => {
      if (prefersReduced) {
        renderStatic();
      }
    };

    motionQuery.addEventListener("change", handleMotionChange);
    window.addEventListener("resize", handleResize);
    syncPlayback();

    return () => {
      stopLoop();
      observer?.disconnect();
      motionQuery.removeEventListener("change", handleMotionChange);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <section className="v4-hero-minimal" id="hero-v4" aria-labelledby="v4-hero-heading">
      <h1 className="v4-hero-h1" id="v4-hero-heading">
        Không lo scam, <em>kiểm tra kỹ nội dung mới trả phí.</em>
      </h1>

      <p className="v4-hero-sub">
        Hết cảnh chuyển cọc trên mạng bị chặn nick hay sát giờ nhận bài do AI
        viết. Tiền khóa an toàn tại sàn, đọc kiểm tra kỹ trên web đạt chuẩn mới
        thanh toán.
      </p>

      <div className="v4-quiet-pill-row">
        <div className="v4-quiet-pill">
          <span className="v4-min-ic v4-sz-xs" aria-hidden="true">
            <V4Icon name="shield-seal" />
          </span>
          <span className="v4-quiet-pill-text">
            CỐ VẤN ĐÃ ĐƯỢC XÁC MINH ·{" "}
            <strong>{activeOrders} ĐƠN ĐANG HƯỚNG DẪN</strong> - CHỈ TỪ{" "}
            <strong>200K</strong>
          </span>
          <span className="v4-min-ic v4-sz-xs" aria-hidden="true">
            <V4Icon name="dual-lock" />
          </span>
        </div>
      </div>

      <div className="v4-c1-host">
        <div className="v4-c1-stage" ref={stageRef}>
          <svg
            className="v4-c1-svg"
            viewBox="0 0 560 380"
            fill="none"
            role="img"
            aria-label="Biểu tượng Giỏ mua sắm pha lê nhận đề bài biến hình thành Ổ khóa mở ra Điểm A+, tiền thanh toán và đánh giá 5 sao"
          >
            <defs>
              <radialGradient id="v4C1Halo" cx="50%" cy="54%" r="48%">
                <stop offset="0%" stopColor="#2447E5" stopOpacity="0.13" />
                <stop offset="60%" stopColor="#2447E5" stopOpacity="0.03" />
                <stop offset="100%" stopColor="#2447E5" stopOpacity="0" />
              </radialGradient>
              <linearGradient
                id="v4C1Glass"
                x1="195"
                y1="170"
                x2="365"
                y2="330"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.94" />
                <stop offset="60%" stopColor="#F2F6FF" stopOpacity="0.89" />
                <stop offset="100%" stopColor="#E5EEFE" stopOpacity="0.86" />
              </linearGradient>
              <linearGradient
                id="v4C1Mouth"
                x1="280"
                y1="168"
                x2="280"
                y2="194"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#B9CCF9" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#6B8AF2" stopOpacity="0.3" />
              </linearGradient>
              <clipPath id="v4C1Clip">
                <path d="M 80 0 H 480 V 181 L 356 322 H 204 L 80 181 Z" />
              </clipPath>
            </defs>

            <circle cx="280" cy="234" r="146" fill="url(#v4C1Halo)" />
            <ellipse
              cx="280"
              cy="348"
              rx="70"
              ry="8"
              fill="#0D2259"
              fillOpacity="0.07"
            />
            <circle
              ref={rippleRef}
              cx="280"
              cy="248"
              r={initialFrame.rippleR}
              stroke="#2447E5"
              strokeWidth="1.1"
              opacity={initialFrame.rippleOpacity}
            />

            <path
              ref={rearStrapRef}
              d="M 242 178 C 242 108, 318 108, 318 178"
              stroke="#B6CAFA"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity={initialFrame.toteOpacity}
            />
            <ellipse
              ref={mouthRef}
              cx="280"
              cy="180"
              rx="88"
              ry="10.5"
              fill="url(#v4C1Mouth)"
              stroke="#C6D6FB"
              strokeWidth="1"
              opacity={initialFrame.toteOpacity}
            />

            <g clipPath="url(#v4C1Clip)">
              <g
                ref={doc1Ref}
                opacity={initialFrame.docs[0].opacity}
                transform={initialFrame.docs[0].transform}
              >
                <rect
                  x="-25"
                  y="-31"
                  width="50"
                  height="62"
                  rx="8"
                  fill="#FFFFFF"
                  stroke="#CAD8FA"
                  strokeWidth="1.2"
                />
                <rect
                  x="-18"
                  y="-22"
                  width="22"
                  height="5"
                  rx="2.5"
                  fill="#EEF2FC"
                />
                <line
                  x1="-18"
                  y1="-10"
                  x2="18"
                  y2="-10"
                  stroke="#2447E5"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <line
                  x1="-18"
                  y1="-2"
                  x2="14"
                  y2="-2"
                  stroke="#93AFFA"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <text
                  x="-18"
                  y="19"
                  fill="#2447E5"
                  fontSize="8.5"
                  fontWeight="700"
                >
                  Tiểu luận
                </text>
              </g>

              <g
                ref={doc2Ref}
                opacity={initialFrame.docs[1].opacity}
                transform={initialFrame.docs[1].transform}
              >
                <rect
                  x="-27"
                  y="-32"
                  width="54"
                  height="64"
                  rx="8.5"
                  fill="#FFFFFF"
                  stroke="#BFD0FA"
                  strokeWidth="1.2"
                />
                <rect
                  x="-19"
                  y="-22"
                  width="38"
                  height="21"
                  rx="4"
                  fill="#F2F6FF"
                />
                <line
                  x1="-9"
                  y1="-6"
                  x2="-9"
                  y2="-12"
                  stroke="#2447E5"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <line
                  x1="0"
                  y1="-6"
                  x2="0"
                  y2="-16"
                  stroke="#2447E5"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <line
                  x1="9"
                  y1="-6"
                  x2="9"
                  y2="-19"
                  stroke="#2447E5"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <text
                  x="-18"
                  y="21"
                  fill="#2447E5"
                  fontSize="8.5"
                  fontWeight="700"
                >
                  Slide 200k
                </text>
              </g>

              <g
                ref={doc3Ref}
                opacity={initialFrame.docs[2].opacity}
                transform={initialFrame.docs[2].transform}
              >
                <rect
                  x="-25"
                  y="-31"
                  width="50"
                  height="62"
                  rx="8"
                  fill="#FFFFFF"
                  stroke="#CAD8FA"
                  strokeWidth="1.2"
                />
                <polyline
                  points="-16,-6 -6,-15 4,-9 15,-20"
                  fill="none"
                  stroke="#2447E5"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <line
                  x1="-17"
                  y1="5"
                  x2="14"
                  y2="5"
                  stroke="#93AFFA"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <text
                  x="-17"
                  y="20"
                  fill="#2447E5"
                  fontSize="8.5"
                  fontWeight="700"
                >
                  SPSS · Code
                </text>
              </g>
            </g>

            <g
              ref={shackleGrpRef}
              opacity={initialFrame.shackleOpacity}
              transform={initialFrame.shackleTransform}
            >
              <path
                ref={shackleRef}
                d={initialFrame.shackleD}
                stroke="#9BB4FA"
                strokeWidth="9.5"
                strokeLinecap="round"
              />
            </g>

            <path
              ref={bodyRef}
              d={initialFrame.bodyD}
              fill="url(#v4C1Glass)"
              stroke="#CFDDFB"
              strokeWidth="1.4"
            />
            <path
              ref={rimRef}
              d={initialFrame.rimD}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              opacity="0.85"
            />

            <g ref={frontStrapRef} opacity={initialFrame.toteOpacity}>
              <circle
                cx="236"
                cy="196"
                r="3.8"
                fill="#FFFFFF"
                stroke="#98B2FA"
                strokeWidth="1.8"
              />
              <circle
                cx="324"
                cy="196"
                r="3.8"
                fill="#FFFFFF"
                stroke="#98B2FA"
                strokeWidth="1.8"
              />
              <path
                d="M 236 196 C 236 106, 324 106, 324 196"
                stroke="#98B2FA"
                strokeWidth="5.2"
                strokeLinecap="round"
              />
            </g>

            <rect x="259" y="218" width="42" height="42" rx="13" fill="#2447E5" />
            <path
              d="M 280 232.5 L 276.2 243.5 H 278.7 L 280 239.8 L 281.3 243.5 H 283.8 L 280 232.5 Z"
              fill="#FFFFFF"
            />
            <rect
              x="232"
              y="276"
              width="96"
              height="5"
              rx="2.5"
              fill="#E3EBFC"
            />
            <rect
              ref={bar1Ref}
              x="232"
              y="276"
              width={initialFrame.bar1Width}
              height="5"
              rx="2.5"
              fill="#2447E5"
            />
            <rect
              x="232"
              y="287"
              width="96"
              height="5"
              rx="2.5"
              fill="#E6EEFC"
            />
            <rect
              ref={bar2Ref}
              x="232"
              y="287"
              width={initialFrame.bar2Width}
              height="5"
              rx="2.5"
              fill="#6384F8"
            />
          </svg>

          <div className="v4-c1-rewards" aria-hidden="true">
            <div
              ref={rw1Ref}
              className="v4-porcelain-chip is-hero-grade"
              style={{
                opacity: initialFrame.rewards[0].opacity,
                transform: initialFrame.rewards[0].transform,
              }}
            >
              <span className="v4-p-badge-a">A+</span>
              <div>
                <div className="v4-p-title">Điểm A+ · 9,6/10</div>
                <div className="v4-p-sub">Chuẩn học thuật</div>
              </div>
            </div>

            <div
              ref={rw2Ref}
              className="v4-porcelain-chip"
              style={{
                opacity: initialFrame.rewards[1].opacity,
                transform: initialFrame.rewards[1].transform,
              }}
            >
              <span className="v4-p-badge-money">
                <V4Icon name="banknote" />
              </span>
              <div>
                <div className="v4-p-title v4-p-title-emerald">+550.000đ</div>
                <div className="v4-p-sub">Giải ngân tức thì</div>
              </div>
            </div>

            <div
              ref={rw3Ref}
              className="v4-porcelain-chip"
              style={{
                opacity: initialFrame.rewards[2].opacity,
                transform: initialFrame.rewards[2].transform,
              }}
            >
              <span className="v4-p-badge-star">
                <V4Icon name="star-solid" />
              </span>
              <div>
                <div className="v4-p-title">
                  <span>5.0</span>
                  <FiveStarsSvg />
                </div>
                <div className="v4-p-sub">Đánh giá bài xuất sắc</div>
              </div>
            </div>

            <div
              ref={rw4Ref}
              className="v4-porcelain-chip"
              style={{
                opacity: initialFrame.rewards[3].opacity,
                transform: initialFrame.rewards[3].transform,
              }}
            >
              <span className="v4-p-badge-soft">
                <V4Icon name="shield-seal" />
              </span>
              <div>
                <div className="v4-p-title">+15% Hoàn cọc</div>
                <div className="v4-p-sub">Đúng hạn cam kết</div>
              </div>
            </div>

            <div
              ref={rw5Ref}
              className="v4-porcelain-chip"
              style={{
                opacity: initialFrame.rewards[4].opacity,
                transform: initialFrame.rewards[4].transform,
              }}
            >
              <span className="v4-p-badge-soft">A</span>
              <div>
                <div className="v4-p-title">Điểm A · 98%</div>
                <div className="v4-p-sub">Sạch nguyên bản</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default CrystalToteLockHero;
