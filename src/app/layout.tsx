import type { Metadata, Viewport } from "next";
import "@fontsource-variable/national-park/index.css";
import "./globals.css";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const title = "PyroScan: forest fire danger, today and the next five days";
const description = "A live world map of satellite fire detections, with a forest fire danger rating for any place on Earth. Open data, open method.";

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title,
  description,
  applicationName: "PyroScan",
  alternates: { canonical: "/" },
  openGraph: { title, description, type: "website", url: "/", siteName: "PyroScan" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#43291a" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
