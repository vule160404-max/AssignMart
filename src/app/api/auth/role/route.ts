import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error:
        "Mỗi tài khoản chỉ chọn 1 vai trò cố định ngay từ đầu (Khách đặt bài hoặc Cộng tác viên) và không thể chuyển đổi.",
    },
    { status: 403 }
  );
}
