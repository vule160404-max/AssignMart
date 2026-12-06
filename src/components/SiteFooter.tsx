import Link from "next/link";
import { Phone, Mail } from "lucide-react";
import { AssignMartBrand } from "@/components/icons/AmIcon";
import { BRAND_CONFIG } from "@/config/brand";
import { FOOTER_LINK_COLUMNS, HOME_ROUTE } from "@/config/navigation";

export function SiteFooter() {
  return (
    <footer className="am-site-footer">
      <div className="am-site-footer__inner">
        <div className="am-site-footer__grid">
          <div className="am-site-footer__brand-col">
            <AssignMartBrand href={HOME_ROUTE} variant="dark" />
            <p className="am-site-footer__slogan">{BRAND_CONFIG.slogan}</p>
            <p className="am-site-footer__desc">
              Nền tảng định hướng phương pháp &amp; hướng dẫn chi tiết học thuật
              khóa cọc hai chiều minh bạch cho mọi đơn hàng từ 200.000đ.
            </p>

            <div className="mt-4 space-y-1.5 text-[13px] text-[#CBD5E1]">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
                <span className="font-semibold text-white">Hotline hỗ trợ:</span>
                <a
                  href={`tel:${BRAND_CONFIG.contactPhonesE164[0]}`}
                  className="font-mono font-bold text-[#93C5FD] hover:text-white hover:underline"
                >
                  {BRAND_CONFIG.contactPhones[0]}
                </a>
                <span className="text-[#64748B]">·</span>
                <a
                  href={`tel:${BRAND_CONFIG.contactPhonesE164[1]}`}
                  className="font-mono font-bold text-[#93C5FD] hover:text-white hover:underline"
                >
                  {BRAND_CONFIG.contactPhones[1]}
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
                <a
                  href={`mailto:${BRAND_CONFIG.contactEmail}`}
                  className="font-mono text-[12.5px] text-[#9BA5C6] hover:text-white hover:underline"
                >
                  {BRAND_CONFIG.contactEmail}
                </a>
              </div>
            </div>
          </div>

          {FOOTER_LINK_COLUMNS.map((column) => (
            <div key={column.id} className="am-site-footer__col">
              <h2 className="am-site-footer__col-title">{column.title}</h2>
              <ul className="am-site-footer__list">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="am-site-footer__link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="am-site-footer__bottom">
          <span>
            2026 {BRAND_CONFIG.name} · Hotline:{" "}
            <a
              href={`tel:${BRAND_CONFIG.contactPhonesE164[0]}`}
              className="am-site-footer__link font-mono"
            >
              {BRAND_CONFIG.contactPhones[0]}
            </a>{" "}
            /{" "}
            <a
              href={`tel:${BRAND_CONFIG.contactPhonesE164[1]}`}
              className="am-site-footer__link font-mono"
            >
              {BRAND_CONFIG.contactPhones[1]}
            </a>
          </span>
          <span>
            Bảo mật danh tính hai chiều {BRAND_CONFIG.buyerPrefix}xxxx và{" "}
            {BRAND_CONFIG.workerPrefix}xxxx · Đơn hàng từ 200.000đ.
          </span>
        </div>
      </div>
    </footer>
  );
}
