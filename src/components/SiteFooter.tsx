import Link from "next/link";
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
              Nền tảng bảo chứng giao dịch học thuật hai chiều minh bạch cho mọi
              đơn hàng từ 200.000đ.
            </p>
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
            2026 {BRAND_CONFIG.name} · Hệ sinh thái học thuật minh bạch cùng
            AssignTrack.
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
