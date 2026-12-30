// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute, notFound } from "@tanstack/react-router";

import { ProductPage } from "@/components/products/ProductPage";
import { getProduct } from "@/data/products";
import { getDict, useT } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/products/$productId")({
  loader: ({ params }) => {
    const product = getProduct(params.productId);
    if (!product) throw notFound();
    return { id: product.id };
  },
  head: ({ loaderData, params }) => {
    const t = getDict();
    if (!loaderData) {
      return pageHead({
        title: t.common.notFoundTitle,
        description: t.common.notFoundBody,
        path: `/products/${params.productId}`,
        noindex: true,
      });
    }
    const c = t.products[loaderData.id];
    return pageHead({
      title: `Hosanna ${c.name} | ${c.tagline}`,
      description: c.summary,
      path: `/products/${loaderData.id}`,
      keywords: `hosanna ${c.name}, ${c.tagline}, church software`,
    });
  },
  component: ProductRoute,
  notFoundComponent: ProductNotFound,
  errorComponent: ProductNotFound,
});

function ProductRoute() {
  const { id } = Route.useLoaderData();
  const product = getProduct(id);
  return product ? <ProductPage product={product} /> : <ProductNotFound />;
}

function ProductNotFound() {
  const t = useT();
  return (
    <div className="mx-auto max-w-md px-5 py-32 text-center">
      <h1 className="font-display text-4xl text-foreground">{t.common.notFoundTitle}</h1>
      <p className="mt-3 text-muted-foreground">{t.common.notFoundBody}</p>
    </div>
  );
}
