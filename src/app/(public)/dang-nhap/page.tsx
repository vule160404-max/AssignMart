import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

interface DangNhapRedirectProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DangNhapRedirectPage({
  searchParams,
}: DangNhapRedirectProps) {
  const sp = searchParams ? await searchParams : undefined;
  const qs = new URLSearchParams();
  if (sp) {
    for (const [k, v] of Object.entries(sp)) {
      if (typeof v === "string" && v.length > 0) {
        qs.set(k, v);
      } else if (Array.isArray(v) && typeof v[0] === "string") {
        qs.set(k, v[0]);
      }
    }
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  redirect(`/login${suffix}`);
}
