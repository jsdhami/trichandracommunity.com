import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { navigationLinks } from "@/lib/navigation";

export function SiteFooter() {
  return (
    <footer>
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link className="brand brand-light" href="/"><span className="brand-mark"><span className="brand-monogram">TC</span></span><span><strong>Tri-Chandra Community</strong><small>ACADEMIC RESOURCE HUB</small></span></Link>
          <p>The academic resource hub for Tribhuvan University students.</p>
        </div>
        <div><h3>Explore</h3>{navigationLinks.slice(0, 3).map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</div>
        <div><h3>Resources</h3>{navigationLinks.slice(3, 6).map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</div>
        <div><h3>Community</h3><Link href="/about">About us</Link><Link href="/contribute">Contribute</Link><a href="mailto:trichandracommunity@gmail.com">Contact</a></div>
      </div>
      <div className="container footer-bottom"><span>© {new Date().getFullYear()} Tri-Chandra Community</span><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/contribute">Share a resource <ArrowRight size={13} /></Link></div></div>
    </footer>
  );
}
