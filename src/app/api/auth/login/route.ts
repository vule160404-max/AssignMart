import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error:
        "AssignMart chỉ hỗ trợ đăng nhập xác thực trực tiếp bằng tài khoản Google (không sử dụng mật khẩu).",
    },
    { status: 403 }
  );
}
