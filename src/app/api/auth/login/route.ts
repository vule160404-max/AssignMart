import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error: "AssignMart chỉ hỗ trợ đăng nhập bằng tài khoản Google.",
    },
    { status: 403 }
  );
}
