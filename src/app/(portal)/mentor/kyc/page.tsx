import { redirect } from "next/navigation";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { MentorKycClient } from "@/components/portal/MentorKycClient";

export const dynamic = "force-dynamic";

export default async function MentorKycPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/mentor/kyc");
  if (!isUserOnboardingComplete(user)) redirect("/onboarding");

  const [profile, docs] = await Promise.all([
    prisma.mentorProfile.findUnique({ where: { userId: user.id } }),
    prisma.mentorKycDocument.findMany({
      where: { mentorId: user.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const specialties = (() => {
    try {
      const parsed = JSON.parse(profile?.specialties ?? "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  return (
    <MentorKycClient
      publicCode={user.publicCode}
      username={user.username ?? user.mentorUsername ?? user.publicCode}
      initialStatus={profile?.verificationStatus ?? "NONE"}
      initialDegree={profile?.degreeLevel ?? "Cử nhân"}
      initialSpecialties={specialties}
      initialBio={profile?.bio ?? ""}
      initialDocs={docs.map((d) => ({
        id: d.id,
        docType: d.docType,
        note: d.note,
        status: d.status,
        reviewNote: d.reviewNote,
        createdAt: d.createdAt.toISOString(),
      }))}
    />
  );
}
