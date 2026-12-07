import Divider from '@/app/components/Divider';
import HeroSection from './home/HeroSection';
import FeaturedSection from './home/FeaturedSection';
import OfferSection from './home/OfferSection';
import LibraryCabinetBanner from './home/LibraryCabinetBanner';
import FeelingSection from './home/FeelingSection';
import TestimonialsSection from './home/TestimonialsSection';
import ChaiKhanaSection from './home/ChaiKhanaSection';
import HowToOrderSection from './home/HowToOrderSection';
import InstagramSection from './home/InstagramSection';
import ContactSection from './home/ContactSection';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { storeJsonLd } from '@/app/lib/seoShared';
import { INSTAGRAM_URL } from '@/app/lib/site';

export default function HomePage() {
  usePageMeta({
    path: '/',
    jsonLd: storeJsonLd(window.location.origin, [INSTAGRAM_URL]),
  });
  return (
    <main id="home">
      <HeroSection />
      <Divider />
      <OfferSection />
      <Divider />
      <FeaturedSection />
      <FeelingSection />
      <TestimonialsSection />
      <LibraryCabinetBanner />
      <Divider />
      <ChaiKhanaSection />
      <Divider />
      <HowToOrderSection />
      <Divider />
      <InstagramSection />
      <Divider />
      <ContactSection />
    </main>
  );
}
