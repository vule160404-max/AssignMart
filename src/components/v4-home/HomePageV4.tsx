import "@/styles/v4-home.css";
import { AcademicCategoryTabs } from "./AcademicCategoryTabs";
import { CrystalToteLockHero } from "./CrystalToteLockHero";
import { InteractivePipelineSection } from "./InteractivePipelineSection";
import { MinimalValueCards } from "./MinimalValueCards";
import { RoyalCtaBanner } from "./RoyalCtaBanner";
import { TurnitinPromoBand } from "./TurnitinPromoBand";

/**
 * Component tong hop tron ven Trang Chinh AssignMart V4 (Aesthetic Minimal):
 * 1. CrystalToteLockHero (Slogan chinh thuc + Quiet Trust Pill + TH 01 Pha Le Dai Phun Dung)
 * 2. TurnitinPromoBand (Lien ket nhanh toi tab Check Turnitin 250 tu ben ngoai & tab full PDF ben trong)
 * 3. InteractivePipelineSection (Cua so doi 45/55 chon 3 don mau dien hoat 4 buoc doi soat)
 * 4. AcademicCategoryTabs (4 tab nhom hoc phan tu 200.000d + bien nhan mau + link /sanh-don?nhom=...)
 * 5. MinimalValueCards (3 the cam ket Aesthetic Minimal khong hop long hop)
 * 6. RoyalCtaBanner (Dai bang xanh hoang gia in chim o khoa chu A dan toi /dang-nhap)
 */
export function HomePageV4() {
  return (
    <div className="v4-home-root">
      <CrystalToteLockHero />
      <TurnitinPromoBand />
      <InteractivePipelineSection />
      <AcademicCategoryTabs />
      <MinimalValueCards />
      <RoyalCtaBanner />
    </div>
  );
}

export default HomePageV4;
