import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Package } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { useProduct } from '@/app/queries/products';
import { formatPrice } from '@/app/lib/format';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import ImageGallery from '@/app/components/ImageGallery';
import WishlistButton from '@/app/wishlist/WishlistButton';
import AddToCartButton, { StockLabel } from '@/app/cart/AddToCartButton';

/** A keepsake's own page (/product/:id) — gallery, description, Add to Cart. */
export default function ProductDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();

  const productQuery = useProduct(id, i18n.language);
  const product = productQuery.data ?? null;
  const error = productQuery.isError ? getErrorMessage(productQuery.error) : '';

  if (productQuery.isPending) {
    return (
      <PageFrame>
        <Loader label={t('common.loadingProduct')} />
      </PageFrame>
    );
  }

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
  };
  return (
    <PageFrame>
      <Link
        to={`/category/${product.category.slug}`}
        className="mb-8 inline-flex items-center gap-2 text-sm opacity-75 transition hover:opacity-100"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('product.backTo', { category: product.category.name })}
      </Link>
      <section className="grid gap-12 lg:grid-cols-[minmax(260px,420px)_1fr] lg:items-start">
        <div className="mx-auto w-full max-w-sm lg:max-w-none">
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

        <div className="py-2">
          <Link
            to={`/category/${product.category.slug}`}
            className="mb-4 inline-block text-[10px] uppercase tracking-widest text-accent transition hover:text-ember"
          >
            · {product.category.name} ·
          </Link>
          <h1 className="mb-6 text-4xl leading-tight tracking-[0.04em] sm:text-5xl">
            {product.name}
          </h1>

          <p className="mb-10 max-w-2xl whitespace-pre-line text-base leading-8 opacity-85">
            {product.description}
          </p>

          <div className="mb-10 h-px max-w-xs bg-border" />

          <div className="flex flex-wrap items-center gap-8">
            <p className="text-3xl tracking-[0.04em] text-ember">{formatPrice(product.price)}</p>
            <div className="flex items-center gap-3">
              <AddToCartButton item={item} />
              <WishlistButton item={item} variant="inline" />
            </div>
          </div>
          <StockLabel
            stockStatus={product.stockStatus}
            stockRemaining={product.stockRemaining}
            className="mt-4 block text-sm"
          />
        </div>
      </section>
    </PageFrame>
  );
}
