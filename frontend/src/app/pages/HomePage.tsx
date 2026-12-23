import Divider from '@/app/components/Divider';
import HeroSection from './home/HeroSection';
import FeaturedSection from './home/FeaturedSection';
import OfferSection from './home/OfferSection';
import GiftCardBanner from './home/GiftCardBanner';
import LibraryCabinetBanner from './home/LibraryCabinetBanner';
import FeelingSection from './home/FeelingSection';
import TestimonialsSection from './home/TestimonialsSection';
import ChaiKhanaSection from './home/ChaiKhanaSection';
import HowToOrderSection from './home/HowToOrderSection';
import InstagramSection from './home/InstagramSection';
import ContactSection from './home/ContactSection';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { homeJsonLd } from '@/app/lib/seoShared';

export default function HomePage() {
  usePageMeta({
    path: '/',
    jsonLd: homeJsonLd(window.location.origin),
  });
  return (
    <main id="home">
      <HeroSection />
      <Divider />
      <OfferSection />
      <GiftCardBanner />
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
