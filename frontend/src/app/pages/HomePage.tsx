import HeroSection from './home/HeroSection';
import FeaturedSection from './home/FeaturedSection';
import OfferSection from './home/OfferSection';
import GiftCardBanner from './home/GiftCardBanner';
import FeelingSection from './home/FeelingSection';
import TestimonialsSection from './home/TestimonialsSection';
import ChaiKhanaSection from './home/ChaiKhanaSection';
import DeliverySection from './home/DeliverySection';
import AbroadBanner from './home/AbroadBanner';
import InstagramSection from './home/InstagramSection';
import Divider from '@/app/components/Divider';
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
      <FeaturedSection />
      <FeelingSection />
      <TestimonialsSection />
      <ChaiKhanaSection />
      {/* Both sit on the plain paper, so the ornament marks where one ends. */}
      <Divider />
      <DeliverySection />
      {/* Readers abroad: a pointer to /delivery-abroad (only while it is on). */}
      <AbroadBanner />
      <InstagramSection />
    </main>
  );
}
