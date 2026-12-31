import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { AppHeader, AppFooter } from "@/components/chrome";
import { JsonLd } from "@/components/shared";
import { siteUrl } from "@/lib/site";
import styles from "@/styles/site.module.css";
import "./globals.css";
const bodyFont = localFont({
  src: "../public/fonts/roboto-condensed.ttf",
  variable: "--font-body-family",
  weight: "100 900",
  display: "swap",
});
const displayFont = localFont({
  src: "../public/fonts/lilita-one.ttf",
  variable: "--font-display-family",
  weight: "400",
  display: "swap",
});
export const metadata: Metadata = {
  verification: { other: { "msvalidate.01": "D8EF052A74B4BB3D3229205232205792" } },
  metadataBase: new URL(siteUrl),
  applicationName: "Just Volleyball Fan Site",
  openGraph: { type: "website", siteName: "Just Volleyball", images: [{ url: "/images/og-image.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", images: ["/images/og-image.png"] },
  title: "Just Volleyball",
  description:
    "Skins, character codes, guides and useful tools for Just Volleyball players.",
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icon.png", type: "image/png", sizes: "192x192" }],
    apple: "/apple-icon.png",
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${bodyFont.variable} ${displayFont.variable}`}>
      <head>
        <script
          id="google-adsense"
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5652478305322054"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <Script
          id="pvuv"
          strategy="afterInteractive"
          src="https://www.pvuv.ai/f.js"
          data-site="KVd9dU4q"
          data-api="https://in.pvuv.ai"
          data-ns="uxiqckyt"
        />
        <Script id="google-tag-manager" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-KHNB43V9');`}
        </Script>
        <Script id="make-this-better" strategy="afterInteractive">
          {`var mtbScript = document.createElement('script');
mtbScript.src = 'https://unpkg.com/makethisbetter@1';
mtbScript.async = true;
mtbScript.onload = function () {
  MakeThisBetter.init({projectKey: 'mtb_proj_1VL66g1mTzX4j1GIS7WGxK3FQ5BgLRIS'});
};
document.head.appendChild(mtbScript);`}
        </Script>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <div className={styles.siteBackground} aria-hidden="true" />
        <div className="container">
          <AppHeader />
          <aside className={styles.promotion} aria-label="Sponsored">
            <div data-gf-promo="pvearn" data-uxiqckyt-slot="pvearn" />
          </aside>
        </div>
        <main id="main" className={`container ${styles.main}`}>
          {children}
        </main>
        <AppFooter />
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Just Volleyball",
            url: siteUrl,
            inLanguage: "en",
            description: "An independent Just Volleyball player resource.",
          }}
        />
      </body>
    </html>
  );
}
