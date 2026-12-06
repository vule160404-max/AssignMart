import { describe, expect, it } from "vitest";
import { translateViToEn } from "@/lib/i18n/vi-en-dictionary";

describe("VI -> EN Bilingual Dictionary & Translator", () => {
  it("translates exact navbar, modal, and homepage strings while preserving leading/trailing whitespace", () => {
    expect(translateViToEn("Đơn của tôi")).toBe("My Orders");
    expect(translateViToEn(" Theo dõi đơn hàng ")).toBe(" Order Tracking ");
    expect(translateViToEn("Cài đặt tài khoản")).toBe("Account Settings");
    expect(translateViToEn("Nạp & Rút tiền")).toBe("Deposit & Withdraw");
    expect(translateViToEn("Cài đặt chưa được lưu!")).toBe("Unsaved Changes!");
    expect(translateViToEn("Không lo scam,")).toBe("Zero deposit scams,");
    expect(translateViToEn("kiểm tra kỹ nội dung mới trả phí.")).toBe(
      "inspect every detail before you pay."
    );
    expect(translateViToEn("184 ĐƠN ĐANG HƯỚNG DẪN")).toBe("184 ACTIVE GUIDES");
    expect(translateViToEn("Đang tải không gian làm việc")).toBe(
      "Loading workspace"
    );
  });

  it("translates dynamic runtime counts, role badges, and escrow steps cleanly", () => {
    expect(translateViToEn("Có 2 thay đổi cài đặt chưa được lưu")).toBe(
      "2 unsaved setting changes"
    );
    expect(translateViToEn("Có 1 thay đổi cài đặt chưa được lưu")).toBe(
      "1 unsaved setting change"
    );
    expect(translateViToEn("Khách hàng · #K-3001")).toBe("Client · #K-3001");
    expect(translateViToEn("18 phút trước")).toBe("18 mins ago");
    expect(
      translateViToEn("Giữ nguyên vẹn 200.000đ tại sàn (Phí đặt bài: 0đ)")
    ).toBe("200.000đ held 100% in escrow (0đ buyer fee)");
  });

  it("never alters standalone @usernames, #codes, emails, URLs, or VND amounts", () => {
    expect(translateViToEn("@minhkhoa98")).toBe("@minhkhoa98");
    expect(translateViToEn("#UE-261206-4812")).toBe("#UE-261206-4812");
    expect(translateViToEn("leevu160404@gmail.com")).toBe(
      "leevu160404@gmail.com"
    );
    expect(translateViToEn("550.000đ")).toBe("550.000đ");
  });
});
