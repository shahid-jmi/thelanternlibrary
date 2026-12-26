import { useLocation, useNavigate, useParams } from 'react-router';
import { DetailSkeleton } from '@/app/components/Skeletons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
import Breadcrumbs from '@/app/components/Breadcrumbs';
import { shelfOr } from '@/app/lib/lastShelf';
import { getErrorMessage, isNotFoundError } from '@/app/api/client';
import NotFoundPage from '@/app/pages/NotFoundPage';
import LoadErrorPage from '@/app/pages/LoadErrorPage';
import { useProduct, useRelatedProducts } from '@/app/queries/products';
import PriceTag from '@/app/components/PriceTag';
import { RatingSummary } from '@/app/components/Stars';
import BackInStockForm from '@/app/components/BackInStockForm';
import RelatedShelf from '@/app/components/RelatedShelf';
import RecentlyViewedShelf from '@/app/components/RecentlyViewedShelf';
import ReviewsSection, { REVIEWS_ANCHOR } from '@/app/components/reviews/ReviewsSection';
import ProductCard from '@/app/components/ProductCard';
import PageFrame from '@/app/components/PageFrame';
import ImageGallery from '@/app/components/ImageGallery';
import BuyBar from '@/app/cart/BuyBar';
import DeliveryNote from '@/app/cart/DeliveryNote';
import WishlistButton from '@/app/wishlist/WishlistButton';
import AddToCartButton, { StockLabel, canBuy } from '@/app/cart/AddToCartButton';
import PersonalizationForm, { PersonalizeSubmitButton } from '@/app/cart/PersonalizationForm';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { breadcrumbJsonLd, productJsonLd } from '@/app/lib/seoShared';

/** A keepsake's own page (/product/:id) — gallery, description, Add to Cart. */
export default function ProductDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();

  const productQuery = useProduct(id, i18n.language);
  const product = productQuery.data ?? null;
  const error = productQuery.isError ? getErrorMessage(productQuery.error) : '';
  const related = useRelatedProducts(id, i18n.language).data ?? [];
  const navigate = useNavigate();
  const location = useLocation();

  // Old /product/<id> links (and slugs from before a rename) move to the
  // readable address, so there's one URL per product for sharing and search.
  useEffect(() => {
    if (product && id && id !== product.slug) {
      navigate(`/product/${product.slug}${location.search}${location.hash}`, { replace: true });
    }
  }, [product, id, navigate, location.search, location.hash]);

  const path = product ? `/product/${product.slug}` : undefined;
  usePageMeta({
    pending: !product,
    title: product ? product.name : null,
    description: product?.description,
    image: product?.images[0]?.url ?? null,
    path,
    type: 'product',
    jsonLd: product
      ? [
          productJsonLd(
            {
              name: product.name,
              description: product.description,
              slug: product.slug,
              price: product.price,
              imageUrl: product.images[0]?.url ?? null,
              isAvailable: product.isAvailable,
              stockStatus: product.stockStatus,
              ratingAverage: product.ratingAverage,
              ratingCount: product.ratingCount,
              category: product.category.name,
            },
            `${window.location.origin}${path}`
          ),
          breadcrumbJsonLd(window.location.origin, [
            { name: t('nav.home'), path: '/' },
            { name: t('keepsakes.title'), path: '/keepsakes' },
            { name: product.category.name, path: `/category/${product.category.slug}` },
            { name: product.name, path: `/product/${product.slug}` },
          ]),
        ]
      : null,
  });

  if (productQuery.isPending) {
    return (
      <DetailSkeleton
        label={t('common.loadingProduct')}
        aspect="aspect-[4/5]"
        columns="lg:grid-cols-[minmax(260px,420px)_1fr]"
      />
    );
  }

  if (isNotFoundError(productQuery.error)) return <NotFoundPage heading={t('product.notFound')} />;

  if (error || !product) {
    return <LoadErrorPage message={error} onRetry={() => void productQuery.refetch()} />;
  }

  const item = {
    itemType: 'product' as const,
    itemId: product._id,
    title: product.name,
    subtitle: product.category.name,
    price: product.price,
    coverImageUrl: product.coverImage?.thumbUrl ?? null,
    isAvailable: product.isAvailable,
    stockStatus: product.stockStatus,
    needsPersonalization: product.personalization !== null,
  };
  const personalization = product.personalization;
  return (
    <PageFrame>
      {/* Each list link returns to that list as it was left, if it was the last one browsed. */}
      <Breadcrumbs
        items={[
          { label: t('nav.home'), to: '/' },
          { label: t('keepsakes.title'), to: shelfOr('/keepsakes') },
          {
            label: product.category.name,
            to: shelfOr(`/category/${product.category.slug}`),
          },
          { label: product.name },
        ]}
      />
      <section className="grid gap-8 lg:grid-cols-[minmax(260px,420px)_1fr] lg:items-start lg:gap-12">
        {/* Full width on phones: the photo is the product, and the buy bar
            keeps the price and button in view. */}
        <div className="mx-auto w-full sm:max-w-md lg:max-w-none">
          <ImageGallery
            images={product.images}
            alt={product.name}
            aspect="aspect-[4/5]"
            mat
            fallback={
              <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center opacity-70">
                <Package className="h-12 w-12" />
                <span className="text-xl">{product.name}</span>
              </div>
            }
            overlay={
              !product.isAvailable && (
                <span className="absolute start-4 top-4 rounded-sm bg-destructive px-2.5 py-1 text-sm text-destructive-foreground shadow-sm">
                  {t('product.unavailable')}
                </span>
              )
            }
          />
        </div>

        <div className="lg:py-2">
          <div className="text-center lg:text-start">
            <h1 className="text-3xl leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              {product.name}
            </h1>
            <RatingSummary
              average={product.ratingAverage}
              count={product.ratingCount}
              href={`#${REVIEWS_ANCHOR}`}
              className="mt-3"
            />
            {/* Price straight under the name, on every screen. */}
            <p className="mt-4 lg:mt-5">
              <PriceTag
                price={product.price}
                compareAtPrice={product.compareAtPrice}
                showPercent
                className="text-2xl tracking-tight text-ember lg:text-3xl"
              />
            </p>
          </div>

          {/* Personalized products: the customer's message goes in before the button. */}
          {personalization && (
            <PersonalizationForm item={item} spec={personalization} className="mt-6 max-w-2xl" />
          )}

          {/* Desktop: the buttons right under the price. Phones use the bar below. */}
          <div className="mt-6 hidden lg:block">
            <div className="flex items-center gap-3">
              {personalization ? (
                <PersonalizeSubmitButton item={item} />
              ) : (
                <AddToCartButton item={item} />
              )}
              <WishlistButton item={item} variant="inline" />
            </div>
            <StockLabel
              stockStatus={product.stockStatus}
              stockRemaining={product.stockRemaining}
              className="mt-4 block text-sm"
            />
          </div>

          {canBuy(item) && <DeliveryNote className="mt-5 text-center lg:text-start" />}

          {!canBuy(item) && (
            <BackInStockForm
              itemType="product"
              itemId={product._id}
              className="mx-auto mt-6 max-w-md lg:mx-0"
            />
          )}

          <p className="mt-8 max-w-prose whitespace-pre-line border-t border-border pt-8 text-base leading-8 opacity-85">
            {product.description}
          </p>
        </div>
      </section>

      <ReviewsSection itemType="product" itemId={product._id} />

      <RelatedShelf
        count={related.length}
        title={t('related.moreFrom', { category: product.category.name })}
      >
        {related.map((relatedProduct) => (
          <ProductCard key={relatedProduct._id} product={relatedProduct} compact />
        ))}
      </RelatedShelf>

      <RecentlyViewedShelf current={{ itemType: 'product', id: product._id }} />

      <BuyBar
        item={item}
        stockStatus={product.stockStatus}
        stockRemaining={product.stockRemaining}
        compareAtPrice={product.compareAtPrice}
        action={
          personalization ? (
            <PersonalizeSubmitButton item={item} className="max-[360px]:px-4" />
          ) : undefined
        }
      />
    </PageFrame>
  );
}
