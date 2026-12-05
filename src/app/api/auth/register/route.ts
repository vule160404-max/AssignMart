import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error:
        "AssignMart đã ngừng đăng ký tài khoản thủ công bên ngoài. Vui lòng đăng nhập trực tiếp bằng tài khoản Google.",
    },
    { status: 403 }
  );
}
