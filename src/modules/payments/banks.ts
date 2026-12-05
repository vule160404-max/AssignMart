export interface VietQRBank {
  code: string;
  bin: string;
  shortName: string;
  name: string;
  logo: string;
  aliases: string[];
}

function makeBank(
  code: string,
  bin: string,
  shortName: string,
  name: string,
  aliases: string[],
): VietQRBank {
  return {
    code,
    bin,
    shortName,
    name,
    logo: `https://api.vietqr.io/img/${code}.png`,
    aliases,
  };
}

export const VIETQR_BANKS: readonly VietQRBank[] = [
  makeBank("VCB", "970436", "Vietcombank", "Ngân hàng TMCP Ngoại Thương Việt Nam", ["vcb", "vietcombank", "ngoai thuong"]),
  makeBank("MB", "970422", "MBBank", "Ngân hàng TMCP Quân Đội", ["mb", "mbbank", "mb bank", "quan doi"]),
  makeBank("TCB", "970407", "Techcombank", "Ngân hàng TMCP Kỹ Thương Việt Nam", ["tcb", "techcombank", "ky thuong"]),
  makeBank("ACB", "970416", "ACB", "Ngân hàng TMCP Á Châu", ["acb", "a chau"]),
  makeBank("ICB", "970415", "VietinBank", "Ngân hàng TMCP Công Thương Việt Nam", ["icb", "ctg", "vietinbank", "vietin", "cong thuong"]),
  makeBank("BIDV", "970418", "BIDV", "Ngân hàng TMCP Đầu Tư và Phát Triển Việt Nam", ["bidv", "dau tu va phat trien"]),
  makeBank("TPB", "970423", "TPBank", "Ngân hàng TMCP Tiên Phong", ["tpb", "tpbank", "tien phong"]),
  makeBank("VPB", "970432", "VPBank", "Ngân hàng TMCP Việt Nam Thịnh Vượng", ["vpb", "vpbank", "thinh vuong"]),
  makeBank("CAKE", "546034", "CAKE", "Ngân hàng số CAKE by VPBank", ["cake", "cake by vpbank"]),
  makeBank("TIMO", "963388", "Timo", "Ngân hàng số Timo by Ban Viet Bank", ["timo", "timo bank"]),
  makeBank("STB", "970403", "Sacombank", "Ngân hàng TMCP Sài Gòn Thương Tín", ["stb", "sacombank", "sai gon thuong tin"]),
  makeBank("VIB", "970441", "VIB", "Ngân hàng TMCP Quốc Tế Việt Nam", ["vib", "quoc te"]),
  makeBank("MSB", "970426", "MSB", "Ngân hàng TMCP Hàng Hải Việt Nam", ["msb", "maritime bank", "hang hai"]),
  makeBank("HDB", "970437", "HDBank", "Ngân hàng TMCP Phát Triển TP.HCM", ["hdb", "hdbank", "hd bank"]),
  makeBank("SHB", "970443", "SHB", "Ngân hàng TMCP Sài Gòn - Hà Nội", ["shb", "sai gon ha noi"]),
  makeBank("VBA", "970405", "Agribank", "Ngân hàng Nông Nghiệp và Phát Triển Nông Thôn Việt Nam", ["vba", "agribank", "agri", "nong nghiep"]),
  makeBank("OCB", "970448", "OCB", "Ngân hàng TMCP Phương Đông", ["ocb", "phuong dong"]),
  makeBank("LPB", "970449", "LPBank", "Ngân hàng TMCP Lộc Phát Việt Nam", ["lpb", "lpbank", "lien viet", "lienvietpostbank"]),
  makeBank("SEAB", "970440", "SeABank", "Ngân hàng TMCP Đông Nam Á", ["seab", "seabank", "dong nam a"]),
  makeBank("EIB", "970431", "Eximbank", "Ngân hàng TMCP Xuất Nhập Khẩu Việt Nam", ["eib", "eximbank", "exim"]),
  makeBank("SCBVL", "970429", "SCB", "Ngân hàng TMCP Sài Gòn", ["scb", "scbvl", "sai gon"]),
  makeBank("NAB", "970428", "NamABank", "Ngân hàng TMCP Nam Á", ["nab", "nam a", "namabank"]),
  makeBank("BAB", "970409", "BacABank", "Ngân hàng TMCP Bắc Á", ["bab", "bac a", "bacabank"]),
  makeBank("ABB", "970425", "ABBANK", "Ngân hàng TMCP An Bình", ["abb", "abbank", "an binh"]),
  makeBank("VAB", "970427", "VietABank", "Ngân hàng TMCP Việt Á", ["vab", "viet a", "vietabank"]),
  makeBank("NCB", "970419", "NCB", "Ngân hàng TMCP Quốc Dân", ["ncb", "quoc dan"]),
  makeBank("PGB", "970430", "PGBank", "Ngân hàng TMCP Thịnh Vượng và Phát Triển", ["pgb", "pgbank", "petrolimex"]),
  makeBank("VIETBANK", "970433", "VietBank", "Ngân hàng TMCP Việt Nam Thương Tín", ["vietbank", "vbb", "viet nam thuong tin"]),
  makeBank("BVB", "970438", "BVBank", "Ngân hàng TMCP Bản Việt", ["bvb", "bvbank", "ban viet", "vietcapital"]),
  makeBank("KLB", "970452", "KienlongBank", "Ngân hàng TMCP Kiên Long", ["klb", "kienlongbank", "kien long"]),
  makeBank("CBB", "970444", "CBBank", "Ngân hàng TM TNHH MTV Xây Dựng Việt Nam", ["cbb", "cbbank", "xay dung"]),
  makeBank("GPB", "970408", "GPBank", "Ngân hàng TM TNHH MTV Dầu Khí Toàn Cầu", ["gpb", "gpbank", "dau khi"]),
  makeBank("OJB", "970414", "OceanBank", "Ngân hàng TM TNHH MTV Đại Dương", ["ojb", "oceanbank", "dai duong"]),
  makeBank("DOB", "970406", "DongABank", "Ngân hàng TMCP Đông Á", ["dob", "dong a", "dongabank", "vikki"]),
  makeBank("SGICB", "970400", "SaigonBank", "Ngân hàng TMCP Sài Gòn Công Thương", ["sgicb", "saigonbank", "sai gon cong thuong"]),
  makeBank("PVCB", "970412", "PVcomBank", "Ngân hàng TMCP Đại Chúng Việt Nam", ["pvcb", "pvcombank", "dai chung"]),
  makeBank("SHBVN", "970424", "ShinhanBank", "Ngân hàng TNHH MTV Shinhan Việt Nam", ["shbvn", "shinhan", "shinhanbank"]),
  makeBank("WVN", "970457", "Woori", "Ngân hàng TNHH MTV Woori Việt Nam", ["wvn", "woori", "wooribank"]),
  makeBank("UOB", "970458", "UnitedOverseas", "Ngân hàng United Overseas Bank Việt Nam", ["uob", "united overseas"]),
  makeBank("CIMB", "422589", "CIMB", "Ngân hàng TNHH MTV CIMB Việt Nam", ["cimb"]),
  makeBank("HLO", "970442", "HongLeong", "Ngân hàng TNHH MTV Hong Leong Việt Nam", ["hlo", "hong leong", "hongleong"]),
  makeBank("HSBC", "458761", "HSBC", "Ngân hàng TNHH MTV HSBC Việt Nam", ["hsbc"]),
] as const;

function normalizeQuery(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function getBankByCodeOrBin(codeOrBin: string): VietQRBank | undefined {
  if (!codeOrBin || typeof codeOrBin !== "string") {
    return undefined;
  }
  const clean = codeOrBin.trim().toUpperCase();
  if (!clean) {
    return undefined;
  }
  return VIETQR_BANKS.find(
    (b) =>
      b.code.toUpperCase() === clean ||
      b.bin === clean ||
      b.aliases.some((a) => a.toUpperCase() === clean),
  );
}

export function findBank(query: string): VietQRBank | undefined {
  if (!query || typeof query !== "string") {
    return undefined;
  }

  const direct = getBankByCodeOrBin(query);
  if (direct) {
    return direct;
  }

  const norm = normalizeQuery(query);
  if (!norm) {
    return undefined;
  }

  // Exact match on normalized shortName or alias
  const exact = VIETQR_BANKS.find(
    (b) =>
      normalizeQuery(b.code) === norm ||
      normalizeQuery(b.shortName) === norm ||
      b.aliases.some((alias) => normalizeQuery(alias) === norm),
  );
  if (exact) {
    return exact;
  }

  // Substring match on normalized shortName, aliases, or full name
  return VIETQR_BANKS.find(
    (b) =>
      normalizeQuery(b.shortName).includes(norm) ||
      norm.includes(normalizeQuery(b.shortName)) ||
      b.aliases.some((alias) => {
        const na = normalizeQuery(alias);
        return na.length >= 2 && (na.includes(norm) || norm.includes(na));
      }) ||
      normalizeQuery(b.name).includes(norm),
  );
}
