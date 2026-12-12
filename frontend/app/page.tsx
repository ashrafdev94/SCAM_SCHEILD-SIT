import { Hero } from "@/components/landing/hero";
import { MobilePwaSection } from "@/components/landing/mobile-pwa-section";
import {
  Contact,
  DemoPreview,
  Faq,
  Features,
  HowItWorks,
  PrivacySection,
  Technology,
  Threats,
} from "@/components/landing/sections";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

export default function LandingPage() {
  return (
    <>
      <SiteNav />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <Technology />
        <Threats />
        <DemoPreview />
        <MobilePwaSection />
        <PrivacySection />
        <Faq />
        <Contact />
      </main>
      <SiteFooter />
    </>
  );
}
