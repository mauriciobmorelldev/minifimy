import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { Be_Vietnam_Pro, Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@/components/Analytics";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SiteLockedScreen } from "@/components/SiteLockedScreen";
import { CampaignWaitingScreen } from "@/components/CampaignWaitingScreen";
import { WhatsAppFimy } from "@/components/WhatsAppFimy";
import { CartProvider } from "@/context/cart-context";
import { BlackFridayProvider } from "@/context/black-friday-context";
import { FeedbackProvider } from "@/context/feedback-context";
import { buildStoreMenu } from "@/lib/category-menu";
import { blackFridayPreview } from "@/lib/black-friday";
import { isBlackFridayActive } from "@/lib/black-friday-server";
import { christmasCapsuleSlug, isChristmasThemeActive } from "@/lib/christmas-theme";
import { getStoreCategories } from "@/lib/woocommerce";
import { getSiteSettings } from "@/lib/wordpress";
import { getPreviewRemainingMs, getStorePreviewConfig, hasStorePreviewAccess, previewCookie, waitingHeader } from "@/lib/store-preview-access";
import "./globals.css";

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "MiniFimy",
  url: "https://minifimy.com",
  logo: "https://minifimy.com/brand/logo.svg",
  sameAs: ["https://www.instagram.com/minifimybebe"],
};

const googleTagHead = (
  <head>
    <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-N3VHH4BP" />
    <script id="google-tag-init" dangerouslySetInnerHTML={{ __html: `
      window.dataLayer = window.dataLayer || [];
      function gtag(){window.dataLayer.push(arguments);}
      gtag('js', new Date());
    ` }} />
  </head>
);

const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://minifimy.com"),
  title: {
    default: "MiniFimy | Ropa para bebés",
    template: "%s | MiniFimy",
  },
  description:
    "Ropita suave, cómoda y con mucho amor. Descubrí colecciones para bebés en MiniFimy.",
  icons: {
    icon: [{ url: "/icon", type: "image/png", sizes: "256x256" }],
    apple: [{ url: "/icon", type: "image/png", sizes: "256x256" }],
  },
  openGraph: {
    title: "MiniFimy | Ropa para bebés",
    description:
      "Ropita suave, cómoda y con mucho amor. Descubrí colecciones para bebés en MiniFimy.",
    siteName: "MiniFimy",
    type: "website",
    locale: "es_AR",
  },
  twitter: {
    card: "summary_large_image",
    title: "MiniFimy | Ropa para bebés",
    description:
      "Ropita suave, cómoda y con mucho amor. Descubrí colecciones para bebés en MiniFimy.",
  },
};

function isHiddenCatalogMenuItem(href: string) {
  try {
    const url = new URL(href, "https://minifimy.com");
    return url.pathname.replace(/\/$/, "") === "/catalogo/sin-categorizar";
  } catch {
    return false;
  }
}

const siteLocked =
  process.env.NEXT_PUBLIC_SITE_LOCKED === "true" ||
  (process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_SITE_LOCKED !== "false");
const localPreviewCart = blackFridayPreview && !process.env.WOOCOMMERCE_URL && !process.env.WORDPRESS_URL;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const previewConfig = getStorePreviewConfig();
  if (previewConfig) {
    const token = (await cookies()).get(previewCookie)?.value;
    const remainingMs = getPreviewRemainingMs(previewConfig.opensAt);
    if (remainingMs > 0 && !hasStorePreviewAccess(token, previewConfig)) {
      const invalidPassword = (await headers()).get(waitingHeader) === "error";
      return (
        <html lang="es" className={`${beVietnam.variable} ${plusJakarta.variable}`}>
          {googleTagHead}
          <body className="bg-[#241415] font-body text-[#fff2ec] antialiased">
            <CampaignWaitingScreen opensAt={previewConfig.opensAt} remainingMs={remainingMs} invalidPassword={invalidPassword} />
          </body>
        </html>
      );
    }
  }

  if (siteLocked && !previewConfig) {
    return (
      <html lang="es" className={`${beVietnam.variable} ${plusJakarta.variable}`}>
        {googleTagHead}
        <body className="min-h-screen bg-background font-body text-on-surface antialiased selection:bg-primary-container selection:text-on-primary-container">
          <SiteLockedScreen />
          <Analytics />
        </body>
      </html>
    );
  }

  const [siteSettings, storeCategories] = await Promise.all([getSiteSettings(), getStoreCategories()]);
  const mainMenu = buildStoreMenu(storeCategories);
  const campaignPreview = isBlackFridayActive();
  const christmasTheme = !campaignPreview && isChristmasThemeActive();
  const showChristmasCapsule = christmasTheme && storeCategories.some(({ slug }) => slug === christmasCapsuleSlug);

  return (
    <html lang="es" className={`${beVietnam.variable} ${plusJakarta.variable}`}>
      {googleTagHead}
      <body
        data-black-friday-theme={campaignPreview ? "true" : undefined}
        data-christmas-theme={christmasTheme ? "true" : undefined}
        className="min-h-screen bg-background font-body text-on-surface antialiased selection:bg-primary-container selection:text-on-primary-container"
      >
        <BlackFridayProvider active={campaignPreview}>
        <FeedbackProvider>
          <CartProvider localPreview={localPreviewCart} showShippingOnAdd={campaignPreview}>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:absolute focus:left-6 focus:top-6 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-sm"
            >
              Saltar al contenido
            </a>
            <Header navLinks={mainMenu} campaignPreview={campaignPreview} localPreviewCart={localPreviewCart} showChristmasCapsule={showChristmasCapsule} />
            <div id="main-content">{children}</div>
            <Footer
              exploreLinks={siteSettings.footerExploreMenu.filter((item) => !isHiddenCatalogMenuItem(item.href))}
              supportLinks={siteSettings.footerSupportMenu.filter((item) => !isHiddenCatalogMenuItem(item.href))}
            />
            <WhatsAppFimy phone={siteSettings.whatsappPhone} message={siteSettings.whatsappMessage} messages={siteSettings.whatsappMessages} />
          </CartProvider>
        </FeedbackProvider>
        </BlackFridayProvider>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
        <Analytics />
      </body>
    </html>
  );
}
