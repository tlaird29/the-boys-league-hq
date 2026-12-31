"use client";

import Link from "next/link";

import { usePathname } from "next/navigation";

import { useEffect, useRef, useState } from "react";

import {
  WEBSITE_NAVIGATION,
  getActiveWebsitePath,
} from "../../lib/website-directory";

export default function LeagueNavigation() {
  const pathname = usePathname();

  const [expanded, setExpanded] =
    useState(false);

  const activePath =
    getActiveWebsitePath(pathname);

  const menuButton = useRef<HTMLButtonElement>(null);

  // Close the disclosure on browser back/forward and programmatic navigation.
  useEffect(() => {
    setExpanded(false);
  }, [pathname]);

  // Preserve the original newspaper homepage
  // and its existing dashboard navigation.
  if (pathname === "/") {
    return null;
  }

  return (
    <>
      <header
        className="global-league-header"
        onKeyDown={event => {
          if (expanded && event.key === "Escape") {
            event.preventDefault();
            setExpanded(false);
            menuButton.current?.focus();
          }
        }}
      >

        <div className="global-league-brand">
          <Link
            href="/"
            className="global-league-logo"
            onClick={() => setExpanded(false)}
          >
            THE BOYS
            <span>LEAGUE HQ • EST. 2020</span>
          </Link>

          <button
            type="button"
            ref={menuButton}
            className="global-league-menu"
            aria-expanded={expanded}
            aria-controls="league-navigation"
            onClick={() =>
              setExpanded(value => !value)
            }
          >
            {expanded ? "CLOSE MENU" : "MENU"}
          </button>
        </div>

        <nav
          id="league-navigation"
          aria-label="League navigation"
          className={
            expanded
              ? "global-league-nav expanded"
              : "global-league-nav"
          }
        >
          {WEBSITE_NAVIGATION.map(link => {
            const active =
              activePath === link.href;

            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch={false}
                aria-current={
                  active ? "page" : undefined
                }
                className={
                  active
                    ? "global-league-pill active"
                    : "global-league-pill"
                }
                onClick={() => setExpanded(false)}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

      </header>

      <style jsx global>{`
        .global-league-header {
          position: sticky;
          top: 0;
          z-index: 1000;
          width: 100%;
          box-sizing: border-box;
          background: #14251f;
          border-bottom: 1px solid #315747;
          padding: 14px 20px 16px;
          font-family: Arial, Helvetica, sans-serif;
        }

        .global-league-brand {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 12px;
        }

        .global-league-logo {
          color: #edf7f1;
          text-decoration: none;
          font-size: 22px;
          font-weight: 900;
          letter-spacing: 2px;
          line-height: 1.1;
        }

        .global-league-logo span {
          display: block;
          margin-top: 4px;
          color: #48d6a8;
          font-size: 9px;
          letter-spacing: 1.5px;
        }

        .global-league-menu {
          display: none;
          border: 1px solid #315747;
          border-radius: 6px;
          background: #263d32;
          color: #ffffff;
          min-height: 44px;
          padding: 10px 14px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
        }

        .global-league-nav {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          overflow-x: auto;
          scrollbar-width: thin;
          scrollbar-color: #315747 transparent;
          padding-bottom: 3px;
        }

        .global-league-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-sizing: border-box;
          min-height: 44px;
          padding: 10px 15px;
          border-radius: 999px;
          background: #263d32;
          color: #ffffff;
          font-size: 14px;
          font-weight: 700;
          line-height: 20px;
          text-decoration: none;
          white-space: nowrap;
        }

        .global-league-pill:hover {
          background: #365548;
          color: #ffffff;
        }

        .global-league-pill.active,
        .global-league-pill.active:hover {
          background: #48d6a8;
          color: #14251f;
        }

        .global-league-pill:focus-visible,
        .global-league-menu:focus-visible,
        .global-league-logo:focus-visible {
          outline: 2px solid #48d6a8;
          outline-offset: 3px;
        }

        @media (max-width: 700px) {
          .global-league-header {
            padding: 12px;
          }

          .global-league-brand {
            margin-bottom: 0;
          }

          .global-league-logo {
            font-size: 19px;
          }

          .global-league-menu {
            display: inline-flex;
            align-items: center;
            justify-content: center;
          }

          .global-league-nav {
            display: none;
          }

          .global-league-nav.expanded {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
            gap: 8px;
            margin-top: 14px;
            max-height: 65vh;
            max-height: min(65vh, calc(100dvh - 100px));
            overflow-y: auto;
            overscroll-behavior: contain;
          }

          .global-league-pill {
            width: 100%;
            min-width: 0;
            white-space: normal;
            text-align: center;
            border-radius: 7px;
            font-size: 13px;
          }
        }

        @media (max-width: 360px) {
          .global-league-nav.expanded {
            grid-template-columns: minmax(0, 1fr);
          }

          .global-league-logo {
            font-size: 17px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .global-league-header *,
          .global-league-header *::before,
          .global-league-header *::after {
            transition: none !important;
            animation: none !important;
          }
        }
      `}</style>
    </>
  );
}