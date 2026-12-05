"use client";

import {
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";
import {
  AUTO_MUTE_MINUTES,
  computeNextStrikeState,
  inspectAttachmentShield,
  inspectMessageShield,
  MAX_SANDBOX_STRIKES,
} from "@/components/subpage/anti-leak-sandbox";

interface SandboxFeedEntry {
  id: string;
  senderLabel: string;
  previewText: string;
  allowed: boolean;
  systemNote: string;
}

const INITIAL_FEED: readonly SandboxFeedEntry[] = [
  {
    id: "seed-1",
    senderLabel: "#K-3108 gửi đề bài:",
    previewText:
      "Mình gửi bảng khảo sát 240 mẫu rồi, bạn kiểm tra độ tin cậy và chạy hồi quy trước 21h tối mai giúp mình nhé.",
    allowed: true,
    systemNote:
      "Hợp lệ: Tin nhắn trao đổi bài vở được chuyển thẳng tới #M-402.",
  },
  {
    id: "seed-2",
    senderLabel: "#M-402 thử nhắn số riêng:",
    previewText:
      "Bạn gọi số [Đã ẩn thông tin liên hệ riêng] giúp mình nhé",
    allowed: false,
    systemNote:
      "Đã phát hiện số điện thoại viết bằng chữ. Vui lòng trao đổi trực tiếp ngay tại phòng làm việc ẩn danh của sàn.",
  },
];

const QUICK_TRY_CASES = [
  {
    id: "words",
    label: "Thử gửi SĐT viết bằng chữ",
    kind: "text" as const,
    payload: "Bạn gọi số không chín một hai ba bốn năm sáu bảy tám giúp mình nhé",
  },
  {
    id: "zalo",
    label: "Thử nhắn tên Zalo riêng",
    kind: "text" as const,
    payload: "Kết bạn z.a.l.o mình gửi thêm tài liệu riêng nha",
  },
  {
    id: "academic",
    label: "Thử gửi câu trao đổi bài học thuật",
    kind: "text" as const,
    payload:
      "Mình cần chạy hồi quy 240 mẫu trên Stata 18, hệ số p = 0.004, R2 = 0.85, nộp trước 21h30 ngày 18/12 nhé",
  },
  {
    id: "docx",
    label: "Thử đính kèm file Word (.docx)",
    kind: "docx" as const,
    payload: "Phan_tich_Stata_240_mau_chinh_thuc.docx",
  },
] as const;

const CURTAIN_PRESETS = [
  { pct: 0, label: "0% (Đang khóa)" },
  { pct: 50, label: "50% (So sánh)" },
  { pct: 100, label: "100% (Sau giải ngân)" },
] as const;

function SampleAcademicSheet({ isWatermarked }: { isWatermarked: boolean }) {
  return (
    <div className="vault-doc-sheet">
      <div className="vault-doc-header">
        <span>Chương 4 · Kiểm định mô hình hồi quy (n = 240)</span>
        <strong className={isWatermarked ? "doc-tag-locked" : "doc-tag-clean"}>
          {isWatermarked ? "Đang phủ dấu mờ" : "Bản gốc sạch 100%"}
        </strong>
      </div>
      <p className="vault-doc-body">
        Hệ số tin cậy tổng hợp của 5 thang đo đạt <strong>0.874 (&gt; 0.70)</strong>,
        mọi biến quan sát đều có tương quan biến tổng lớn hơn 0.42 nên đủ điều
        kiện đưa vào phân tích nhân tố khám phá và hồi quy bội.
      </p>
      <div className="vault-doc-formula mono">
        Y = 0.412 * X1 + 0.318 * X2 + 0.205 * X3 (R2 = 0.85, p = 0.002)
      </div>
      <p className="vault-doc-foot-text">
        Kết luận: Cả ba yếu tố tác động cùng chiều ở mức ý nghĩa thống kê 1%,
        phù hợp với giả thuyết nghiên cứu đặt ra tại Chương 2.
      </p>
    </div>
  );
}

export function SecurityVaultSection() {
  const [feed, setFeed] = useState<readonly SandboxFeedEntry[]>(INITIAL_FEED);
  const [activeQuickId, setActiveQuickId] = useState<string>("words");
  const [draftText, setDraftText] = useState("");
  const [strikes, setStrikes] = useState<number>(1);
  const [unlockPct, setUnlockPct] = useState<number>(50);

  const seqRef = useRef(10);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const isMuted = strikes >= MAX_SANDBOX_STRIKES;

  const pushEntry = (entry: Omit<SandboxFeedEntry, "id">, blocked: boolean) => {
    seqRef.current += 1;
    const nextEntry: SandboxFeedEntry = {
      ...entry,
      id: `msg-${seqRef.current}`,
    };
    setFeed((prev) => [...prev.slice(-1), nextEntry]);

    const nextStrikeState = computeNextStrikeState(strikes, blocked);
    setStrikes(nextStrikeState.strikes);
  };

  const handleQuickTry = (item: (typeof QUICK_TRY_CASES)[number]) => {
    if (isMuted) {
      return;
    }
    setActiveQuickId(item.id);

    if (item.kind === "docx") {
      const att = inspectAttachmentShield({
        kind: "clean_docx",
        fileName: item.payload,
      });
      pushEntry(
        {
          senderLabel: "#M-402 nộp tệp bài làm:",
          previewText: `Tệp đính kèm: ${att.fileName} (1,8 MB)`,
          allowed: att.allowed,
          systemNote: `${att.statusLabel}: ${att.message}`,
        },
        !att.allowed
      );
      return;
    }

    const check = inspectMessageShield(item.payload);
    pushEntry(
      {
        senderLabel: check.allowed
          ? "#K-3108 trao đổi bài tập:"
          : "#M-402 thử gửi liên hệ riêng:",
        previewText: check.maskedPreview,
        allowed: check.allowed,
        systemNote: check.allowed
          ? "Hợp lệ: Câu trao đổi học thuật có số liệu đi qua tức thì, không bị chặn nhầm."
          : check.reason ?? "Đã chặn thông tin liên hệ riêng.",
      },
      !check.allowed
    );
  };

  const handleCustomSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMuted) {
      return;
    }

    const trimmed = draftText.trim();
    if (trimmed.length === 0) {
      return;
    }

    setActiveQuickId("");
    const check = inspectMessageShield(trimmed);
    pushEntry(
      {
        senderLabel: "Bạn vừa gõ thử (#K-3108):",
        previewText: check.maskedPreview,
        allowed: check.allowed,
        systemNote: check.allowed
          ? "Hợp lệ: Tin nhắn sạch thông tin riêng, đã chuyển ngay vào phòng làm việc."
          : check.reason ?? "Đã chặn thông tin liên hệ riêng.",
      },
      !check.allowed
    );
    setDraftText("");
  };

  const handleResetSandbox = () => {
    setStrikes(0);
    setDraftText("");
    setActiveQuickId("academic");
    setFeed([INITIAL_FEED[0]]);
  };

  const updateCurtainFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relRatio = (clientX - rect.left) / rect.width;
    const nextUnlock = Math.round(Math.max(0, Math.min(100, relRatio * 100)));
    setUnlockPct(nextUnlock);
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Bỏ qua nếu môi trường giả lập không hỗ trợ pointer capture
    }
    updateCurtainFromClientX(e.clientX);
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateCurtainFromClientX(e.clientX);
  };

  const handleStagePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Bỏ qua an toàn
    }
  };

  const dividerLeftPct = unlockPct;

  const curtainStatusText =
    unlockPct === 0
      ? "Đang khóa 100% dấu mờ"
      : unlockPct === 100
      ? "Đã mở khóa 100% bản sạch"
      : `Đang mở ${unlockPct}% bản sạch`;

  return (
    <section className="vault-band" id="bao-mat">
      <div className="wrap">
        <div className="vault-head">
          <p className="vault-eyebrow">
            Bảo vệ danh tính &amp; chống quỵt chất xám
          </p>
          <h2>Giấu kín tên. Chống tải trộm bài.</h2>
          <p>
            Không lộ trường lớp hay số điện thoại riêng. Bấm thử bộ lọc phòng
            chat bên trái và kéo rèm soi bản thảo bên phải để kiểm chứng trực
            tiếp.
          </p>
        </div>

        <div className="vault-split">
          {/* CỘT TRÁI: PHÒNG CHAT ẨN DANH THỬ NGHIỆM TRỰC TIẾP */}
          <div className="vault-panel">
            <div>
              <div className="vault-panel-head">
                <h3>Phòng chat ẩn danh tự chặn lộ số</h3>
                <div className="vault-panel-meta">
                  <span className="mono">#K-3108 &lt;-&gt; #M-402</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`vault-strike-count${
                      isMuted ? " is-muted" : ""
                    }`}
                    id="vault-strike-counter"
                  >
                    Cảnh báo: {strikes}/{MAX_SANDBOX_STRIKES}
                  </span>
                </div>
              </div>

              <div
                className="vault-try-btns"
                role="group"
                aria-label="Các tình huống bấm thử nhanh"
              >
                {QUICK_TRY_CASES.map((item) => (
                  <button
                    key={item.id}
                    id={`try-btn-${item.id}`}
                    type="button"
                    disabled={isMuted}
                    className={`vault-try-btn${
                      activeQuickId === item.id ? " active" : ""
                    }`}
                    onClick={() => handleQuickTry(item)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div
                className="vault-chat-feed"
                id="vault-chat-feed"
                aria-live="polite"
              >
                {feed.map((msg) => (
                  <div key={msg.id} className="vault-chat-item">
                    <div className="vault-chat-sender">{msg.senderLabel}</div>
                    <div className="vault-chat-bubble">{msg.previewText}</div>
                    <div
                      className={`vault-sys-reply ${
                        msg.allowed ? "ok" : "warn"
                      }`}
                    >
                      {msg.allowed ? (
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                          className="vault-reply-icon"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <path d="m9 12 2 2 4-4" />
                        </svg>
                      ) : (
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                          className="vault-reply-icon"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <line x1="15" y1="9" x2="9" y2="15" />
                          <line x1="9" y1="9" x2="15" y2="15" />
                        </svg>
                      )}
                      <span>{msg.systemNote}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="vault-chat-controls">
              {isMuted ? (
                <div className="vault-mute-box" role="alert">
                  <p>
                    Đã chạm ngưỡng {MAX_SANDBOX_STRIKES}/{MAX_SANDBOX_STRIKES}{" "}
                    lần gửi liên hệ riêng: Phòng chat tự động tạm khóa{" "}
                    {AUTO_MUTE_MINUTES} phút để bảo vệ tiền cọc hai đầu.
                  </p>
                  <button
                    type="button"
                    id="vault-reset-btn"
                    className="vault-reset-btn"
                    onClick={handleResetSandbox}
                  >
                    Đặt lại bản thử
                  </button>
                </div>
              ) : (
                <form
                  className="vault-input-bar"
                  onSubmit={handleCustomSubmit}
                  noValidate
                >
                  <label htmlFor="vault-chat-input" className="sr-only">
                    Gõ thử câu nhắn để kiểm nghiệm bộ lọc phòng chat
                  </label>
                  <input
                    id="vault-chat-input"
                    type="text"
                    maxLength={500}
                    placeholder="Tự gõ thử SĐT, Zalo hoặc câu trao đổi bài..."
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                  />
                  <button
                    type="submit"
                    id="vault-chat-send"
                    className="vault-send-btn"
                  >
                    Gửi thử
                  </button>
                </form>
              )}

              {!isMuted && strikes > 0 && (
                <div className="vault-minor-reset-row">
                  <span>
                    Cố tình lách gửi liên hệ 3 lần sẽ tạm khóa chat 15 phút.
                  </span>
                  <button
                    type="button"
                    className="vault-link-reset"
                    onClick={handleResetSandbox}
                  >
                    Đặt lại 0/3
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* CỘT PHẢI: THANH GẠT KÉO SOI BẢN THẢO ĐÓNG DẤU MỜ (0% - 100%) */}
          <div className="vault-panel">
            <div>
              <div className="vault-panel-head">
                <h3>Kéo rèm soi bản thảo đóng dấu mờ</h3>
                <span className="vault-curtain-lbl" id="curtain-status-label">
                  {curtainStatusText}
                </span>
              </div>

              <div
                className="vault-curtain-presets"
                role="group"
                aria-label="Chọn nhanh mức mở rèm bản thảo"
              >
                {CURTAIN_PRESETS.map((preset) => (
                  <button
                    key={preset.pct}
                    type="button"
                    id={`curtain-preset-${preset.pct}`}
                    className={`vault-try-btn${
                      unlockPct === preset.pct ? " active" : ""
                    }`}
                    onClick={() => setUnlockPct(preset.pct)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div
                ref={stageRef}
                id="vault-curtain-stage"
                className="vault-curtain-stage"
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerEnd}
                onPointerCancel={handleStagePointerEnd}
              >
                {/* LỚP BẢN GỐC SẠCH TINH 100% MỞ DẦN TỪ TRÁI SANG PHẢI */}
                <div
                  className={`vault-doc-clean${
                    unlockPct < 100 ? " is-locked" : " is-unlocked"
                  }`}
                >
                  <SampleAcademicSheet isWatermarked={false} />
                </div>

                {/* LỚP XEM TRƯỚC ĐÓNG DẤU MỜ BÊN PHẢI (CHỐNG BÔI ĐEN SAO CHÉP) */}
                <div
                  className="vault-doc-watermarked"
                  id="vault-wm-layer"
                  style={{ clipPath: `inset(0 0 0 ${unlockPct}%)` }}
                  aria-hidden="true"
                >
                  <SampleAcademicSheet isWatermarked={true} />
                  <div className="vault-wm-pattern">
                    <div className="vault-wm-stamp">
                      ASSIGNMART · CHƯA MỞ KHÓA
                    </div>
                  </div>
                </div>

                {/* THANH CHIA DỌC KÉO TRỰC TIẾP BẰNG CHUỘT / CẢM ỨNG */}
                <div
                  className="vault-curtain-divider"
                  style={{ left: `${dividerLeftPct}%` }}
                  aria-hidden="true"
                >
                  <span className="vault-curtain-knob">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                    >
                      <path d="m9 18-6-6 6-6" />
                      <path d="m15 6 6 6-6 6" />
                    </svg>
                  </span>
                </div>
              </div>
            </div>

            <div className="vault-curtain-controls">
              <div className="vault-slider-row">
                <span>0% Đang khóa</span>
                <label htmlFor="vault-curtain-slider" className="sr-only">
                  Thanh trượt so sánh bản đóng dấu mờ và bản gốc sạch
                </label>
                <input
                  id="vault-curtain-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={unlockPct}
                  aria-valuetext={curtainStatusText}
                  onChange={(e) => setUnlockPct(Number(e.target.value))}
                />
                <span>100% Bản sạch</span>
              </div>

              <div className="vault-doc-notes">
                <span>Đọc kiểm tra trọn vẹn trước khi trả tiền</span>
                <strong className="vault-unlock-highlight">
                  Ưng bài bấm duyệt mở bản sạch ngay
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="vault-footer-cta">
          <p>
            Đăng nhập tài khoản để hệ thống tự động cấp mã ẩn danh{" "}
            <strong className="mono">#K-xxxx</strong> hoặc{" "}
            <strong className="mono">#M-xxxx</strong> trước khi đăng bài và nhận
            đơn.
          </p>
          <Link className="btn vault-cta-btn" href="/login">
            <span>Nhận mã ẩn danh ngay</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
