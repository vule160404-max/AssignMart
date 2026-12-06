import { formatVnd } from "@/config/brand";

export const LIVE_AVG_MIN_VND = 850_000;
export const LIVE_AVG_MAX_VND = 1_180_000;
export const LIVE_ORDERS_BASE = 50;
export const LIVE_ORDERS_MIN = 47;
export const LIVE_ORDERS_MAX = 53;
export const LIVE_ORDERS_TICK_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

export type LiveDirection = "up" | "down";

export interface LiveFeedEvent {
  id: string;
  dir: LiveDirection;
  amountVnd: number;
  text: string;
  shortText: string;
  deltaLabel: string;
  shortDeltaLabel: string;
}

export interface LiveEventInput {
  id?: string;
  dir: LiveDirection;
  amountVnd: number;
  text?: string;
  shortText?: string;
  deltaLabel?: string;
  shortDeltaLabel?: string;
}

export interface LiveState {
  activeOrders: number;
  totalPoolVnd: number;
  avgPerOrderVnd: number;
  lastDirection: LiveDirection | null;
}

export const INITIAL_TAPE_EVENT: LiveFeedEvent = {
  id: "ev-init",
  dir: "up",
  amountVnd: 250_000,
  text: "Vừa xong: #K-3108 nạp tiền đơn Làm Slide thuyết trình nhóm",
  shortText: "#K-3108 nạp đơn Slide nhóm",
  deltaLabel: "+250.000đ vào két",
  shortDeltaLabel: "+250.000đ",
};

/**
 * Chuỗi 8 sự kiện hai chiều cân bằng (4 đơn nạp mới = +2.550.000đ, 4 đơn hoàn tất = -2.550.000đ)
 * trải đều từ đơn nhỏ 250k, 300k, 550k tới đơn lớn 1,45 triệu giúp bộ đếm tự thở mỗi 5 giây
 * mà tỷ lệ trung bình luôn ổn định trong biên [850.000đ, 1.180.000đ].
 */
export const LIVE_FEED_EVENTS: readonly LiveFeedEvent[] = [
  {
    id: "ev-1",
    dir: "up",
    amountVnd: 250_000,
    text: "Vừa xong: #K-3114 nạp tiền đơn Làm 10 trang Slide nhóm",
    shortText: "#K-3114 nạp đơn Slide nhóm",
    deltaLabel: "+250.000đ vào két",
    shortDeltaLabel: "+250.000đ",
  },
  {
    id: "ev-2",
    dir: "down",
    amountVnd: 950_000,
    text: "Vừa xong: #K-2981 nhận file gốc SPSS, giải ngân cho #M-0419",
    shortText: "#K-2981 giải ngân đơn SPSS",
    deltaLabel: "-950.000đ hoàn tất",
    shortDeltaLabel: "-950.000đ",
  },
  {
    id: "ev-3",
    dir: "up",
    amountVnd: 300_000,
    text: "Vừa xong: #K-3115 nạp tiền đơn Bài tập Excel tài chính lẻ",
    shortText: "#K-3115 nạp bài tập Excel",
    deltaLabel: "+300.000đ vào két",
    shortDeltaLabel: "+300.000đ",
  },
  {
    id: "ev-4",
    dir: "down",
    amountVnd: 550_000,
    text: "Vừa xong: #K-3042 duyệt xong Slide tiếng Anh, trả công #M-0812",
    shortText: "#K-3042 hoàn tất Slide Anh",
    deltaLabel: "-550.000đ hoàn tất",
    shortDeltaLabel: "-550.000đ",
  },
  {
    id: "ev-5",
    dir: "up",
    amountVnd: 1_450_000,
    text: "Vừa xong: #K-3116 nạp tiền đơn Chạy mô hình SmartPLS",
    shortText: "#K-3116 nạp đơn SmartPLS",
    deltaLabel: "+1.450.000đ vào két",
    shortDeltaLabel: "+1.450.000đ",
  },
  {
    id: "ev-6",
    dir: "down",
    amountVnd: 300_000,
    text: "Vừa xong: #K-3089 duyệt bài tập xác suất thống kê cho #M-0511",
    shortText: "#K-3089 duyệt bài thống kê",
    deltaLabel: "-300.000đ hoàn tất",
    shortDeltaLabel: "-300.000đ",
  },
  {
    id: "ev-7",
    dir: "up",
    amountVnd: 550_000,
    text: "Vừa xong: #K-3118 nạp tiền đơn Tiểu luận Kinh tế vĩ mô",
    shortText: "#K-3118 nạp đơn Tiểu luận",
    deltaLabel: "+550.000đ vào két",
    shortDeltaLabel: "+550.000đ",
  },
  {
    id: "ev-8",
    dir: "down",
    amountVnd: 750_000,
    text: "Vừa xong: Tự động trả tiền sau 72h đơn Stata cho #M-1108",
    shortText: "Giải ngân 72h đơn Stata",
    deltaLabel: "-750.000đ hoàn tất",
    shortDeltaLabel: "-750.000đ",
  },
] as const;

/**
 * Giá trị mặc định cố định cho bước SSR để khớp 100% với lần hydrate đầu tiên trên trình duyệt.
 * Mốc chuẩn 50 đơn đang hướng dẫn; mỗi 10 phút biến động ngẫu nhiên lên/xuống 1-3 đơn.
 */
export const DEFAULT_SSR_LIVE_STATE: LiveState = {
  activeOrders: 50,
  totalPoolVnd: 49_500_000,
  avgPerOrderVnd: Math.round(49_500_000 / 50),
  lastDirection: null,
};

function clampPoolToAvgBand(activeOrders: number, candidatePoolVnd: number): number {
  const minPool = Math.ceil((activeOrders * LIVE_AVG_MIN_VND) / 50_000) * 50_000;
  const maxPool = Math.floor((activeOrders * LIVE_AVG_MAX_VND) / 50_000) * 50_000;

  if (candidatePoolVnd < minPool) {
    return minPool;
  }
  if (candidatePoolVnd > maxPool) {
    return maxPool;
  }
  return candidatePoolVnd;
}

/**
 * Tính trạng thái khởi tạo xoay quanh mốc 50 đơn theo từng khung 10 phút (biên 47 - 53 đơn).
 */
export function computeInitialLiveState(now: Date): LiveState {
  const bucket10Min = Math.floor(now.getTime() / LIVE_ORDERS_TICK_INTERVAL_MS);
  // Deterministic pseudo-random offset in [-3, +3] changing every 10 minutes
  const hash = Math.abs((bucket10Min * 2654435761) >>> 0);
  const offset = (hash % 7) - 3; // -3..+3 around 50 => 47..53
  const activeOrders = Math.max(
    LIVE_ORDERS_MIN,
    Math.min(LIVE_ORDERS_MAX, LIVE_ORDERS_BASE + offset)
  );

  const targetAvgK = 955 + (hash % 125);
  const rawPoolVnd = Math.round((activeOrders * targetAvgK) / 50) * 50 * 1_000;
  const totalPoolVnd = clampPoolToAvgBand(activeOrders, rawPoolVnd);
  const avgPerOrderVnd = Math.round(totalPoolVnd / activeOrders);

  return {
    activeOrders,
    totalPoolVnd,
    avgPerOrderVnd,
    lastDirection: null,
  };
}

/**
 * Biến động ngẫu nhiên lên/xuống 1–3 đơn mỗi 10 phút quanh mốc 50 đơn (giữ trong [47, 53]).
 */
export function applyTenMinuteOrderJitter(
  state: LiveState,
  randDelta1To3?: number,
  randDir?: LiveDirection
): LiveState {
  const step =
    typeof randDelta1To3 === "number"
      ? Math.max(1, Math.min(3, Math.round(randDelta1To3)))
      : 1 + Math.floor(Math.random() * 3);

  let dir: LiveDirection = randDir ?? (Math.random() < 0.5 ? "up" : "down");
  if (dir === "up" && state.activeOrders >= LIVE_ORDERS_MAX) {
    dir = "down";
  } else if (dir === "down" && state.activeOrders <= LIVE_ORDERS_MIN) {
    dir = "up";
  }

  let nextOrders =
    dir === "up"
      ? Math.min(LIVE_ORDERS_MAX, state.activeOrders + step)
      : Math.max(LIVE_ORDERS_MIN, state.activeOrders - step);

  if (nextOrders === state.activeOrders) {
    dir = dir === "up" ? "down" : "up";
    nextOrders =
      dir === "up"
        ? Math.min(LIVE_ORDERS_MAX, state.activeOrders + 1)
        : Math.max(LIVE_ORDERS_MIN, state.activeOrders - 1);
  }

  const deltaOrders = nextOrders - state.activeOrders;
  const candidatePool = state.totalPoolVnd + deltaOrders * state.avgPerOrderVnd;
  const nextPool = clampPoolToAvgBand(nextOrders, candidatePool);

  return {
    activeOrders: nextOrders,
    totalPoolVnd: nextPool,
    avgPerOrderVnd: Math.round(nextPool / nextOrders),
    lastDirection: dir,
  };
}

/**
 * Áp dụng 1 sự kiện tăng (đơn nạp mới) hoặc giảm (đơn giải ngân hoàn tất) vào trạng thái hiện tại,
 * bảo toàn bất biến activeOrders thuộc [LIVE_ORDERS_MIN, LIVE_ORDERS_MAX]
 * và totalPoolVnd / activeOrders thuộc [LIVE_AVG_MIN_VND, LIVE_AVG_MAX_VND].
 */
export function applyLiveEvent(state: LiveState, event: LiveEventInput): LiveState {
  const cleanAmount = Math.max(50_000, Math.round(Math.abs(event.amountVnd) / 1_000) * 1_000);

  let effectiveDir: LiveDirection = event.dir;
  if (effectiveDir === "down" && state.activeOrders <= LIVE_ORDERS_MIN) {
    effectiveDir = "up";
  } else if (effectiveDir === "up" && state.activeOrders >= LIVE_ORDERS_MAX) {
    effectiveDir = "down";
  }

  const nextOrders =
    effectiveDir === "up" ? state.activeOrders + 1 : state.activeOrders - 1;
  const candidatePool =
    effectiveDir === "up"
      ? state.totalPoolVnd + cleanAmount
      : state.totalPoolVnd - cleanAmount;

  const nextPool = clampPoolToAvgBand(nextOrders, candidatePool);

  return {
    activeOrders: nextOrders,
    totalPoolVnd: nextPool,
    avgPerOrderVnd: Math.round(nextPool / nextOrders),
    lastDirection: effectiveDir,
  };
}

export function buildDeltaLabel(dir: LiveDirection, amountVnd: number): string {
  return dir === "up"
    ? `+${formatVnd(amountVnd)} vào két`
    : `-${formatVnd(amountVnd)} hoàn tất`;
}
