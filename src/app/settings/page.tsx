import { redirect } from "next/navigation";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import { getCurrentUser } from "@/lib/auth";
import {
  getUserWalletSummary,
  listUserWithdrawalRequests,
} from "@/modules/ledger/wallet.service";
import {
  AccountSettingsClient,
  type SettingsTabKey,
} from "@/components/portal/AccountSettingsClient";

export const dynamic = "force-dynamic";

function resolveTab(raw: string | undefined): SettingsTabKey {
  if (raw === "topup" || raw === "profile" || raw === "bank" || raw === "withdraw") {
    return raw;
  }
  return "withdraw";
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) {
    redirect("/login?redirect=/settings");
  }

  const [wallet, withdrawals] = await Promise.all([
    getUserWalletSummary(user.id),
    listUserWithdrawalRequests(user.id),
  ]);

  return (
    <div className="site-shell flex min-h-screen flex-col">
      <Navbar initialUser={user} />
      <main id="main-content" className="flex-1">
        <AccountSettingsClient
          initialUser={user}
          initialWallet={wallet}
          initialWithdrawals={withdrawals}
          initialTab={resolveTab(params.tab)}
        />
      </main>
      <Footer />
    </div>
  );
}
