import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PULSE · Health System Stress Test",
  description: "Rate, crash-test and benchmark health systems. 10Alytics Global Hackathon 2026, Health track."
};

function Logo() {
  return (
    <svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true">
      <polyline points="1,12 8,12 11,4 15,19 19,8 22,12 29,12" fill="none" stroke="#ff7a66" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <div className="top-inner">
            <Link href="/" className="logo"><Logo />PULSE</Link>
            <span className="tagline">Stress tests for health systems</span>
            <nav>
              <Link href="/">Dashboard</Link>
              <a href="/api/health">API</a>
            </nav>
          </div>
        </header>
        {children}
        <footer className="foot">
          Synthetic data (10Alytics Global Hackathon 2026). Not real-world evidence. The crash test is a scenario replay
          (&ldquo;what if the pandemic shock happened again from today&rsquo;s levels, using the latest data, 2024&rdquo;), not an epidemic forecast.
        </footer>
      </body>
    </html>
  );
}
