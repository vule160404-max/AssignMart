import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listForumCategories } from "@/modules/orders/dto-mapper";
import { CreateOrderForm } from "@/components/portal/CreateOrderForm";

export const dynamic = "force-dynamic";

/** Strict ?muc-gia= parsing: 6-8 digit integer, 200.000đ–6.000.000đ, step 50.000đ. */
function parsePrefillAmount(raw: unknown): number | null {
  if (typeof raw !== "string" || !/^[1-9]\d{5,7}$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 200_000 || n > 6_000_000 || n % 50_000 !== 0) {
    return null;
  }
  return n;
}

export default async function NewClientOrderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) redirect("/login?redirect=/client/orders/new");
  if (user.role !== "CLIENT" && user.role !== "ADMIN") return null;

  const categories = await listForumCategories();
  const rawPrice = params["muc-gia"];
  const prefill = parsePrefillAmount(Array.isArray(rawPrice) ? rawPrice[0] : rawPrice);

  return (
    <CreateOrderForm
      initialAmount={prefill}
      categories={categories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
      }))}
    />
  );
}
