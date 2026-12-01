import { HeroSection } from "@/components/home/hero-section";
import { SiteNavbar } from "@/components/layout/site-navbar";

export default function Home() {
  return (
    <>
      <SiteNavbar />
      <main className="flex-1">
        <HeroSection />
      </main>
    </>
  );
}
