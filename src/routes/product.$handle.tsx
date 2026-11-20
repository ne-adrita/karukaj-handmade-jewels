import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, LoaderCircle, Plus, ShoppingBag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getProductByHandle, type ShopifyProduct, type ShopifyVariant } from "@/lib/shopify-storefront";
import { useCartStore } from "@/stores/cart";

export const Route = createFileRoute("/product/$handle")({
  head: () => ({
    meta: [
      { title: "Handmade piece — Karukaj Studio" },
      { name: "description", content: "Explore a handcrafted piece from Karukaj Studio in Dhaka." },
      { property: "og:title", content: "Handmade piece — Karukaj Studio" },
      { property: "og:description", content: "Explore a handcrafted piece from Karukaj Studio in Dhaka." },
      { property: "og:type", content: "product" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProductPage,
});

function ProductPage() {
  const { handle } = Route.useParams();
  const [product, setProduct] = useState<ShopifyProduct | null>(null);
  const [variant, setVariant] = useState<ShopifyVariant | null>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [bagOpen, setBagOpen] = useState(false);
  const addItem = useCartStore((state) => state.addItem);
  const bagCount = useCartStore((state) => state.items.reduce((sum, item) => sum + item.quantity, 0));

  useEffect(() => {
    void useCartStore.persist.rehydrate();
    let active = true;
    getProductByHandle(handle)
      .then((result) => {
        if (!active) return;
        setProduct(result);
        setVariant(result?.variants.edges.find((edge) => edge.node.availableForSale)?.node ?? null);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "The piece couldn’t be found."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [handle]);

  const addToBag = async () => {
    if (!product || !variant) return;
    setAdding(true);
    await addItem(product, variant);
    setAdding(false);
    if (!useCartStore.getState().error) setBagOpen(true);
    else setError(useCartStore.getState().error ?? "Please try again.");
  };

  const price = variant?.price ?? product?.priceRange.minVariantPrice;
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border"><div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 sm:px-8"><Link to="/" className="font-serif text-[21px]">karukaj <span className="text-primary">studio</span></Link><Button asChild variant="ghost" className="text-xs"><Link to="/"><ArrowLeft className="size-4" /> Back to the collection</Link></Button><Button variant="ghost" size="icon" aria-label={`Open shopping bag, ${bagCount} items`} onClick={() => setBagOpen(true)} className="relative"><ShoppingBag className="size-5" />{bagCount > 0 && <span className="absolute right-0 top-0 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] text-primary-foreground">{bagCount}</span>}</Button></div></header>
      {loading ? <div className="flex min-h-[70vh] items-center justify-center gap-3 text-sm text-muted-foreground"><LoaderCircle className="size-5 animate-spin text-primary" />Finding this piece…</div> : product ? (
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-9 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{product.images.edges.length ? product.images.edges.map((image) => <img key={image.node.url} src={image.node.url} alt={image.node.altText ?? product.title} className="aspect-square w-full bg-secondary object-cover" />) : <div className="flex aspect-square items-center justify-center bg-secondary"><ShoppingBag className="size-10 text-muted-foreground/40" /></div>}</div>
          <div className="lg:sticky lg:top-10 lg:self-start lg:pt-8"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Made by hand in Dhaka</p><h1 className="mt-4 font-serif text-[38px] font-normal leading-tight sm:text-5xl">{product.title}</h1>{price && <p className="mt-5 text-lg font-medium">{formatPrice(price.amount, price.currencyCode)}</p>}<p className="mt-6 whitespace-pre-line text-sm leading-7 text-muted-foreground">{product.description || "Thoughtfully made by hand at Karukaj Studio."}</p>
            {product.options.filter((option) => option.name !== "Title").map((option) => <div key={option.name} className="mt-7"><p className="text-xs font-medium">{option.name}</p><div className="mt-2 flex flex-wrap gap-2">{option.values.map((value) => <span key={value} className="border border-border px-3 py-2 text-xs">{value}</span>)}</div></div>)}
            <Button className="mt-8 h-12 w-full rounded-sm" disabled={!variant || adding} onClick={() => void addToBag()}>{adding ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <><Plus className="mr-2 size-4" /> Add to bag</>}{!variant ? <span className="ml-1">Currently unavailable</span> : null}</Button>
            {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
            <p className="mt-4 text-center text-[11px] text-muted-foreground">Handmade with care. Shipping details at checkout.</p>
            <a href="#product-details" className="mt-9 flex items-center justify-between border-y border-border py-4 text-xs font-medium">A little more about this piece <ArrowRight className="size-4" /></a><p id="product-details" className="mt-4 text-xs leading-6 text-muted-foreground">Each Karukaj piece is created with patience and a love for Bengali craft traditions. Small variations are part of its handmade character.</p>
          </div>
        </div>
      ) : <div className="flex min-h-[70vh] flex-col items-center justify-center px-5 text-center"><p className="font-serif text-3xl">This piece isn’t here just yet.</p><p className="mt-3 text-sm text-muted-foreground">{error || "It may have found a new home."}</p><Button asChild className="mt-6"><Link to="/">Back to the collection</Link></Button></div>}
      <footer className="border-t border-border px-5 py-5 text-center text-xs text-muted-foreground"><Link to="/" className="hover:text-primary">Karukaj Studio · Dhaka</Link></footer>
      <div className="sr-only" aria-live="polite">{bagOpen ? "Shopping bag opened" : ""}</div>
    </main>
  );
}

function formatPrice(amount: string, currency: string) {
  try { return new Intl.NumberFormat("en-BD", { style: "currency", currency }).format(Number(amount)); }
  catch { return `${currency} ${Number(amount).toLocaleString("en-BD")}`; }
}