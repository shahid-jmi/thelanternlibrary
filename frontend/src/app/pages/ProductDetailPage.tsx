import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Package } from 'lucide-react';
import { getErrorMessage, isNotFoundError } from '@/app/api/client';
import NotFoundPage from '@/app/pages/NotFoundPage';
import { useProduct, useRelatedProducts } from '@/app/queries/products';
import PriceTag from '@/app/components/PriceTag';
import { RatingSummary } from '@/app/components/Stars';
import BackInStockForm from '@/app/components/BackInStockForm';
import RelatedShelf from '@/app/components/RelatedShelf';
import RecentlyViewedShelf from '@/app/components/RecentlyViewedShelf';
import ReviewsSection, { REVIEWS_ANCHOR } from '@/app/components/reviews/ReviewsSection';
import ProductCard from '@/app/components/ProductCard';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import ImageGallery from '@/app/components/ImageGallery';
import BuyBar from '@/app/cart/BuyBar';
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
            { name: product.category.name, path: `/category/${product.category.slug}` },
            { name: product.name, path: `/product/${product.slug}` },
          ]),
        ]
      : null,
  });

  if (productQuery.isPending) {
    return (
      <PageFrame loading>
        <Loader label={t('common.loadingProduct')} />
      </PageFrame>
    );
  }

  if (isNotFoundError(productQuery.error)) return <NotFoundPage heading={t('product.notFound')} />;

  if (error || !product) {
    return (
      <PageFrame>
        <StatusMessage tone="error">{error || t('product.notFound')}</StatusMessage>
      </PageFrame>
    );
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
      <Link
        to={`/category/${product.category.slug}`}
        className="mb-5 inline-flex items-center gap-2 text-sm opacity-75 transition hover:opacity-100 lg:mb-8"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('product.backTo', { category: product.category.name })}
      </Link>
      <section className="grid gap-8 lg:grid-cols-[minmax(260px,420px)_1fr] lg:items-start lg:gap-12">
        {/* Phones: a smaller photo, so the name and price fit the first screen. */}
        <div className="mx-auto w-full max-w-[17rem] sm:max-w-sm lg:max-w-none">
          <ImageGallery
            images={product.images}
            alt={product.name}
            aspect="aspect-[4/5]"
            fallback={
              <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center opacity-60">
                <Package className="h-12 w-12" />
                <span className="text-xl">{product.name}</span>
              </div>
            }
            overlay={
              !product.isAvailable && (
                <span className="absolute start-5 top-5 rounded-sm bg-destructive px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-destructive-foreground shadow-sm">
                  {t('admin.dashboard.unavailable')}
                </span>
              )
            }
          />
        </div>

        <div className="lg:py-2">
          <div className="text-center lg:text-start">
            <Link
              to={`/category/${product.category.slug}`}
              className="mb-3 inline-block text-[10px] uppercase tracking-widest text-accent transition hover:text-ember lg:mb-4"
            >
              · {product.category.name} ·
            </Link>
            <h1 className="text-3xl leading-tight tracking-[0.04em] sm:text-4xl lg:text-5xl">
              {product.name}
            </h1>
            <RatingSummary
              average={product.ratingAverage}
              count={product.ratingCount}
              href={`#${REVIEWS_ANCHOR}`}
              className="mt-3"
            />
            <p className="mt-4 lg:hidden">
              <PriceTag
                price={product.price}
                compareAtPrice={product.compareAtPrice}
                showPercent
                className="text-2xl tracking-[0.04em] text-ember"
              />
            </p>
          </div>

          <div aria-hidden="true" className="my-6 flex items-center justify-center gap-3 lg:hidden">
            <span className="h-px w-12 bg-border" />
            <span className="h-1.5 w-1.5 rotate-45 bg-accent/60" />
            <span className="h-px w-12 bg-border" />
          </div>

          <p className="max-w-2xl whitespace-pre-line text-base leading-8 opacity-85 lg:mb-10 lg:mt-6">
            {product.description}
          </p>

          {/* Personalized products: the customer's message goes in first. */}
          {personalization && (
            <PersonalizationForm
              item={item}
              spec={personalization}
              className="mt-6 max-w-2xl lg:mb-8 lg:mt-0"
            />
          )}

          {/* Desktop: price and buttons beside the photo. Phones use the bar below. */}
          <div className="hidden lg:block">
            <div className="mb-10 h-px max-w-xs bg-border" />
            <div className="flex flex-wrap items-center gap-8">
              <PriceTag
                price={product.price}
                compareAtPrice={product.compareAtPrice}
                showPercent
                className="text-3xl tracking-[0.04em] text-ember"
              />
              <div className="flex items-center gap-3">
                {personalization ? (
                  <PersonalizeSubmitButton item={item} />
                ) : (
                  <AddToCartButton item={item} />
                )}
                <WishlistButton item={item} variant="inline" />
              </div>
            </div>
            <StockLabel
              stockStatus={product.stockStatus}
              stockRemaining={product.stockRemaining}
              className="mt-4 block text-sm"
            />
          </div>

          {!canBuy(item) && (
            <BackInStockForm itemType="product" itemId={product._id} className="mt-6 max-w-md" />
          )}
        </div>
      </section>

      <ReviewsSection itemType="product" itemId={product._id} />

      <RelatedShelf count={related.length}>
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
