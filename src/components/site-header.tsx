"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navigationLinks } from "@/lib/navigation";

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  function closeMenu() {
    setMenuOpen(false);
    menuButtonRef.current?.focus();
  }

  useEffect(() => {
    if (!menuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  return (
    <header className={`topbar${menuOpen ? " menu-open" : ""}`}>
      <div className="container nav">
        <Link className="brand" href="/" aria-label="Tri-Chandra Community home" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark"><span className="brand-monogram">TC</span></span>
          <span>
            <strong>Tri-Chandra Community</strong>
            <small>ACADEMIC RESOURCE HUB</small>
          </span>
        </Link>
        <nav className="nav-links" aria-label="Main navigation">
          {navigationLinks.map(([label, href]) => (
            <Link className={isActivePath(pathname, href) ? "active" : undefined} aria-current={isActivePath(pathname, href) ? "page" : undefined} key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="nav-actions">
          <a className="login-button" href="https://buymemomo.com/jsdhami" target="_blank" rel="noopener noreferrer">Donate now</a>
          <button
            className="mobile-menu-toggle"
            type="button"
            ref={menuButtonRef}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
      {menuOpen && <button className="mobile-menu-backdrop" type="button" aria-label="Dismiss navigation overlay" onClick={closeMenu} />}
      <nav className="mobile-menu" id="mobile-navigation" aria-label="Mobile navigation" hidden={!menuOpen}>
            {navigationLinks.map(([label, href]) => (
              <Link
                className={isActivePath(pathname, href) ? "active" : undefined}
                aria-current={isActivePath(pathname, href) ? "page" : undefined}
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </Link>
            ))}
            <a className="mobile-menu-contribute" href="https://buymemomo.com/" target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)}>Donate now</a>
      </nav>
    </header>
  );
}
