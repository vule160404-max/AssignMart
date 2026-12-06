import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  SHOWCASE_EXPERTS,
  SHOWCASE_EXPERT_EMAIL_SUFFIX,
  seedShowcaseExpertProfiles,
} from "@/modules/community/seed-mentors.service";
import {
  getMentorDossierByCode,
  listVerifiedMentorDossiers,
} from "@/modules/orders/dto-mapper";

describe("Showcase Multi-Field Vietnamese Expert Profiles", () => {
  beforeAll(async () => {
    const requiredCategories = [
      { slug: "thong-ke-kinh-te-luong", name: "Thống kê & Kinh tế lượng", sortOrder: 1 },
      { slug: "kinh-te-quan-tri", name: "Kinh tế & Quản trị Kinh doanh", sortOrder: 2 },
      { slug: "tai-chinh-ke-toan", name: "Tài chính - Ngân hàng & Kế toán", sortOrder: 3 },
      { slug: "cntt-khoa-hoc-du-lieu", name: "CNTT, AI & Khoa học Dữ liệu", sortOrder: 4 },
      { slug: "ky-thuat-tu-dong-hoa", name: "Kỹ thuật & Tự động hóa", sortOrder: 5 },
      { slug: "ngon-ngu-dich-thuat", name: "Ngôn ngữ & Hiệu đính Bài báo", sortOrder: 6 },
      { slug: "de-cuong-phuong-phap-nckh", name: "Đề cương & Phương pháp NCKH", sortOrder: 7 },
    ];
    for (const cat of requiredCategories) {
      await prisma.category.upsert({
        where: { slug: cat.slug },
        update: {},
        create: cat,
      });
    }
  });

  afterAll(async () => {
    const seededUsers = await prisma.user.findMany({
      where: { email: { endsWith: SHOWCASE_EXPERT_EMAIL_SUFFIX } },
      select: { id: true },
    });
    const ids = seededUsers.map((u) => u.id);
    if (ids.length > 0) {
      await prisma.orderReview.deleteMany({ where: { mentorId: { in: ids } } });
      await prisma.order.deleteMany({ where: { mentorId: { in: ids } } });
      await prisma.mentorProfile.deleteMany({ where: { userId: { in: ids } } });
      await prisma.wallet.deleteMany({ where: { userId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
  });

  it("seeds 16 distinct verified multi-field expert profiles idempotently with realistic reviews and zero financial pollution", async () => {
    const firstRun = await seedShowcaseExpertProfiles();
    expect(firstRun.total).toBe(SHOWCASE_EXPERTS.length);
    expect(SHOWCASE_EXPERTS.length).toBe(16);

    // Second run must be completely idempotent (0 new duplicates)
    const secondRun = await seedShowcaseExpertProfiles();
    expect(secondRun.seeded).toBe(0);
    expect(secondRun.total).toBe(16);

    // Covers all 7 categories and all 3 mentor tiers
    const categoriesCovered = new Set(SHOWCASE_EXPERTS.map((e) => e.categorySlug));
    const tiersCovered = new Set(SHOWCASE_EXPERTS.map((e) => e.tier));
    expect(categoriesCovered.size).toBe(7);
    expect(tiersCovered.has("TIER_3_ELITE")).toBe(true);
    expect(tiersCovered.has("TIER_2_VERIFIED")).toBe(true);
    expect(tiersCovered.has("TIER_1_NOVICE")).toBe(true);

    // Verify public dossier DTO lookup & zero identity leak
    const seededEconUser = await prisma.user.findUniqueOrThrow({
      where: { email: `minhtriet_econ${SHOWCASE_EXPERT_EMAIL_SUFFIX}` },
      select: { publicCode: true },
    });
    const sample = await getMentorDossierByCode(seededEconUser.publicCode);
    expect(sample).not.toBeNull();
    expect(sample!.username).toContain("minhtriet_econ");
    expect(sample!.specialties).toContain("Stata 18");
    expect(sample!.recentReviews.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(sample)).not.toContain(SHOWCASE_EXPERT_EMAIL_SUFFIX);
    expect(JSON.stringify(sample)).not.toContain("passwordHash");

    // Verify discipline keyword search finds expected experts
    const mlMentors = await listVerifiedMentorDossiers({ specialty: "PyTorch" });
    expect(mlMentors.some((m) => (m.username ?? "").includes("khoabk_ml"))).toBe(true);

    // Verify zero fake money enters Wallet balances
    const showcaseWallets = await prisma.wallet.findMany({
      where: { user: { email: { endsWith: SHOWCASE_EXPERT_EMAIL_SUFFIX } } },
    });
    expect(showcaseWallets.length).toBe(16);
    for (const w of showcaseWallets) {
      expect(w.availableBalance).toBe(0n);
      expect(w.lockedClientEscrow).toBe(0n);
      expect(w.lockedMentorBond).toBe(0n);
    }
  });
});
