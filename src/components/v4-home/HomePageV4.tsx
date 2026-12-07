import "@/styles/v4-home.css";
import { AcademicCategoryTabs } from "./AcademicCategoryTabs";
import { CrystalToteLockHero } from "./CrystalToteLockHero";
import { InteractivePipelineSection } from "./InteractivePipelineSection";
import { MinimalValueCards } from "./MinimalValueCards";
import { PlagiarismCheckerSection } from "./PlagiarismCheckerSection";
import { RoyalCtaBanner } from "./RoyalCtaBanner";

/**
 * Component tong hop tron ven Trang Chinh AssignMart V4 (Aesthetic Minimal):
 * 1. CrystalToteLockHero (Slogan chinh thuc + Quiet Trust Pill + TH 01 Pha Le Dai Phun Dung)
 * 2. PlagiarismCheckerSection (Cong cu gia lap Turnitin: 500 tu xem truoc + 1 luot dang nhap full 2 PDF)
 * 3. InteractivePipelineSection (Cua so doi 45/55 chon 3 don mau dien hoat 4 buoc doi soat)
 * 4. AcademicCategoryTabs (4 tab nhom hoc phan tu 200.000d + bien nhan mau + link /sanh-don?nhom=...)
 * 5. MinimalValueCards (3 the cam ket Aesthetic Minimal khong hop long hop)
 * 6. RoyalCtaBanner (Dai bang xanh hoang gia in chim o khoa chu A dan toi /dang-nhap)
 */
export function HomePageV4() {
  return (
    <div className="v4-home-root">
      <CrystalToteLockHero />
      <PlagiarismCheckerSection />
      <InteractivePipelineSection />
      <AcademicCategoryTabs />
      <MinimalValueCards />
      <RoyalCtaBanner />
    </div>
  );
}

export default HomePageV4;
