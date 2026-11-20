import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Heart,
  Instagram,
  LoaderCircle,
  Menu,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  getProducts,
  type ShopifyProduct,
  type ShopifyVariant,
} from "@/lib/shopify-storefront";
import { useCartStore } from "@/stores/cart";

const categories = [
  { name: "Terracotta jewellery", filter: "Terracotta", image: "/images/karukaj-terracotta.png", count: "Earth & artistry" },
  { name: "Beaded accessories", filter: "Beaded", image: "/images/karukaj-beaded.png", count: "A little colour" },
  { name: "Handmade earrings", filter: "Earrings", image: "/images/karukaj-editorial-hero.png", count: "Everyday heirlooms" },
  { name: "Bracelets & necklaces", filter: "Bracelet", image: "/images/karukaj-bracelets.png", count: "Made to layer" },
  { name: "Handmade gifts", filter: "Gift", image: "/images/karukaj-gift.png", count: "Made to be given" },
];

const values = [
  { title: "Made by hand", text: "Every piece is shaped slowly, with the care that only human hands can give.", icon: Heart },
  { title: "A story in every detail", text: "Traditional Bengali motifs, reimagined for the way we dress today.", icon: Sparkles },
  { title: "Thoughtful by design", text: "Small-batch pieces, easy to wear and lovely to give.", icon: Check },
  { title: "Made just for you", text: "Tell us your colours, occasion, or little idea. We’ll make it yours.", icon: ArrowUpRight },
];

const galleryImages = [
  { src: "/images/karukaj-terracotta.png", alt: "Handmade terracotta earrings on an ivory ceramic dish" },
  { src: "/images/karukaj-beaded.png", alt: "Hand-strung garnet and pearl beaded necklace" },
  { src: "/images/karukaj-gift.png", alt: "A handcrafted jewellery gift wrapped with a terracotta ribbon" },
  { src: "/images/karukaj-bracelets.png", alt: "Handmade beaded bracelet and earrings" },
];

const navLinks = [
  { label: "Home", href: "#home" },
  { label: "Shop", href: "#shop" },
  { label: "Our story", href: "#story" },
  { label: "Contact", href: "#contact" },
];

// Replace this placeholder with the studio's country-code WhatsApp number, digits only.
const WHATSAPP_CONTACT_NUMBER = "8801XXXXXXXXX";

function normalize(value: string) {
  return value.toLowerCase();
}

function isInCategory(product: ShopifyProduct, category: string) {
  const haystack = normalize([product.title, product.productType, product.description, ...product.tags].join(" "));
  if (category === "Terracotta") return haystack.includes("terracotta") || haystack.includes("clay");
  if (category === "Beaded") return haystack.includes("bead");
  if (category === "Earrings") return haystack.includes("earring") || haystack.includes("jhumka");
  if (category === "Bracelet") return haystack.includes("bracelet") || haystack.includes("necklace");
  if (category === "Gift") return haystack.includes("gift");
  return true;
}

function formatPrice(amount: string, currency: string) {
  try {
    return new Intl.NumberFormat("en-BD", { style: "currency", currency }).format(Number(amount));
  } catch {
    return `${currency} ${Number(amount).toLocaleString("en-BD")}`;
  }
}

function whatsappUrl(message: string) {
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${WHATSAPP_CONTACT_NUMBER}?text=${encoded}`;
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Karukaj Studio — Handmade Jewellery, Made in Dhaka" },
      { name: "description", content: "Discover handcrafted terracotta jewellery, beaded accessories and thoughtful handmade gifts from Karukaj Studio, Dhaka." },
      { property: "og:title", content: "Karukaj Studio — Handmade Jewellery, Made in Dhaka" },
      { property: "og:description", content: "Discover handcrafted terracotta jewellery, beaded accessories and thoughtful handmade gifts from Karukaj Studio, Dhaka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const [products, setProducts] = useState<ShopifyProduct[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">("loading");
  const [catalogError, setCatalogError] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All pieces");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeVariant, setActiveVariant] = useState<ShopifyVariant | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState<"idle" | "success" | "error">("idle");
  const [addedMessage, setAddedMessage] = useState("");

  const cartItems = useCartStore((state) => state.items);
  const cartLoading = useCartStore((state) => state.isLoading);
  const cartError = useCartStore((state) => state.error);
  const addItem = useCartStore((state) => state.addItem);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const syncCart = useCartStore((state) => state.syncCart);
  const checkoutUrl = useCartStore((state) => state.checkoutUrl);
  const itemCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const totalPrice = cartItems.reduce(
    (total, item) => total + Number(item.variant.price.amount) * item.quantity,
    0,
  );

  useEffect(() => {
    void useCartStore.persist.rehydrate();
    let active = true;
    getProducts()
      .then((loaded) => {
        if (!active) return;
        setProducts(loaded);
        setCatalogState("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setCatalogError(error instanceof Error ? error.message : "The collection couldn’t load just now.");
        setCatalogState("error");
      });
    void syncCart();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void syncCart();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [syncCart]);

  useEffect(() => {
    if (!cartOpen) return;
    void syncCart();
  }, [cartOpen, syncCart]);

  const visibleProducts = useMemo(
    () => products.filter((product) => categoryFilter === "All pieces" || isInCategory(product, categoryFilter)),
    [categoryFilter, products],
  );

  const pickCategory = (category: string) => {
    setCategoryFilter(category);
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
  };

  const addProductToBag = async (product: ShopifyProduct, variant?: ShopifyVariant) => {
    const choice = variant ?? product.variants.edges.find((edge) => edge.node.availableForSale)?.node;
    if (!choice) {
      setAddedMessage("This piece is not available right now.");
      return;
    }
    await addItem(product, choice);
    setActiveVariant(choice);
    if (useCartStore.getState().error) {
      setAddedMessage(useCartStore.getState().error ?? "Please try again.");
      return;
    }
    setAddedMessage(`${product.title} added to your bag`);
    setCartOpen(true);
    window.setTimeout(() => setAddedMessage(""), 3000);
  };

  const subscribe = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedEmail = newsletterEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsedEmail) || parsedEmail.length > 254) {
      setNewsletterStatus("error");
      setNewsletterMessage("Please enter a valid email address.");
      return;
    }
    setNewsletterStatus("success");
    setNewsletterMessage("Thanks for your interest — newsletter sign-ups aren’t connected just yet.");
    setNewsletterEmail("");
  };

  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <div className="flex min-h-9 items-center justify-center bg-brand-ink px-4 py-2 text-center text-[10px] font-medium uppercase tracking-[0.13em] text-brand-paper sm:text-xs">
        A little piece of home, made by hand in Dhaka <span className="mx-2 text-gold">✳</span> Made with care, always
      </div>

      <header className="relative z-40 border-b border-border/70 bg-background/95">
        <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:h-[86px] lg:px-12">
          <a href="#home" className="group flex items-center gap-2.5" aria-label="Karukaj Studio home">
            <span className="flex size-9 items-center justify-center rounded-full border border-clay/35 text-clay transition-colors group-hover:bg-clay group-hover:text-primary-foreground">
              <Sparkles className="size-4" strokeWidth={1.4} />
            </span>
            <span>
              <span className="block font-serif text-[19px] leading-none tracking-normal text-foreground sm:text-[21px]">karukaj</span>
              <span className="mt-1 block text-[8px] font-medium uppercase leading-none tracking-[0.27em] text-muted-foreground">studio · dhaka</span>
            </span>
          </a>

          <nav className="hidden items-center gap-10 md:flex" aria-label="Main navigation">
            {navLinks.map((item) => (
              <a key={item.label} className="text-[12px] font-medium capitalize text-foreground/80 transition-colors hover:text-primary" href={item.href}>{item.label}</a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Open shopping bag${itemCount ? `, ${itemCount} items` : ""}`}
              className="relative size-10"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag className="size-[19px]" strokeWidth={1.5} />
              {itemCount > 0 && <span className="absolute right-0 top-0 flex size-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{itemCount}</span>}
            </Button>
            <Button type="button" variant="ghost" size="icon" aria-label={mobileMenuOpen ? "Close menu" : "Open menu"} className="size-10 md:hidden" onClick={() => setMobileMenuOpen((open) => !open)}>
              {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="absolute inset-x-0 top-full flex flex-col border-b border-border bg-background px-5 py-4 shadow-lg md:hidden" aria-label="Mobile navigation">
            {navLinks.map((item) => <a key={item.label} className="border-b border-border/70 py-3 text-sm capitalize last:border-0" href={item.href} onClick={() => setMobileMenuOpen(false)}>{item.label}</a>)}
          </nav>
        )}
      </header>

      <section id="home" className="relative mx-auto grid min-h-[650px] max-w-[1440px] grid-cols-1 items-center px-5 py-10 sm:px-8 md:min-h-[680px] lg:min-h-[690px] lg:grid-cols-[0.95fr_1.05fr] lg:px-12 lg:py-16">
        <div className="relative z-10 order-2 max-w-[590px] py-8 lg:order-1 lg:py-0">
          <p className="mb-6 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary sm:text-xs"><span className="h-px w-8 bg-gold" />Objects with a little soul</p>
          <h1 className="max-w-[570px] font-serif text-[46px] font-normal leading-[1.12] tracking-normal text-foreground sm:text-[56px] lg:text-[64px] xl:text-[69px]">
            Handcrafted with love, <span className="italic text-primary">inspired by tradition.</span>
          </h1>
          <p className="mt-6 max-w-[430px] text-[14px] leading-7 text-muted-foreground sm:text-[15px]">
            Little keepsakes, shaped by hand in Dhaka. Made for everyday rituals, special days and all the stories in between.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-12 rounded-sm bg-primary px-6 font-medium text-primary-foreground shadow-none hover:bg-primary/90">
              <a href="#shop">Explore collection <ArrowRight className="ml-1 size-4" /></a>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-12 rounded-sm border-foreground/20 bg-transparent px-6 font-medium text-foreground shadow-none hover:bg-foreground hover:text-background">
              <a href="#shop">Shop now <ArrowDown className="ml-1 size-4" /></a>
            </Button>
          </div>
          <div className="mt-10 flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex -space-x-1"><span className="size-2 rounded-full bg-clay" /><span className="size-2 rounded-full bg-gold" /><span className="size-2 rounded-full bg-foreground/40" /></span>
            Made slowly. Made with meaning.
          </div>
        </div>
        <div className="relative order-1 mx-auto w-full max-w-[700px] lg:order-2 lg:ml-0 lg:max-w-none">
          <div className="absolute -right-4 -top-3 z-10 hidden size-[84px] items-center justify-center rounded-full border border-gold/60 bg-background/90 text-center text-[9px] font-medium uppercase leading-[1.45] tracking-[0.12em] text-foreground sm:flex lg:-right-5 lg:top-1">
            made with<br />a little love <Heart className="mx-auto mt-1 size-3 text-primary" />
          </div>
          <img src="/images/karukaj-editorial-hero.png" alt="Terracotta and brass handmade earrings arranged on a natural stone plinth" className="aspect-[1.42/1] w-full object-cover object-center" fetchPriority="high" />
          <div className="absolute bottom-4 left-4 bg-background/90 px-4 py-3 backdrop-blur sm:bottom-7 sm:left-7 sm:px-5 sm:py-4">
            <p className="font-serif text-[18px] text-foreground">Clay, colour & craft</p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.17em] text-muted-foreground">A different kind of everyday</p>
          </div>
        </div>
      </section>

      <section className="border-y border-border/70 bg-brand-paper">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 py-4 text-center text-[9px] font-medium uppercase tracking-[0.13em] text-muted-foreground sm:gap-x-14 sm:py-5 sm:text-[10px]">
          <span>Thoughtfully handmade</span><span className="hidden size-1 rounded-full bg-gold sm:block" />
          <span>Rooted in Bengali craft</span><span className="hidden size-1 rounded-full bg-gold sm:block" />
          <span>Small batch, always</span><span className="hidden size-1 rounded-full bg-gold sm:block" />
          <span>Wrapped with love</span>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <SectionHeading eyebrow="A little something for you" title="Find your kind of beautiful" description="For the quiet days, the big celebrations and everything in between." />
        <div className="mt-9 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {categories.map((category, index) => (
            <button type="button" key={category.name} onClick={() => pickCategory(category.filter)} className={`group relative block aspect-[0.79] overflow-hidden bg-secondary text-left ${index === 0 ? "col-span-2 aspect-[1.58] sm:col-span-1 sm:aspect-[0.79]" : ""}`} aria-label={`Shop ${category.name}`}>
              <img src={category.image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/75 via-foreground/5 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 text-background sm:p-4">
                <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-background/75">{category.count}</p>
                <span className="mt-1.5 flex items-end justify-between gap-2 font-serif text-base leading-tight sm:text-[18px]">
                  <span>{category.name}</span><span className="mb-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-background/50 transition-colors group-hover:bg-background group-hover:text-foreground"><ArrowUpRight className="size-3.5" /></span>
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section id="shop" className="border-y border-border/70 bg-secondary/45">
        <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <SectionHeading eyebrow="The good things" title="A few favourites" description="Small-batch pieces, each with its own little story." />
            <a href="#categories" className="inline-flex items-center gap-2 pb-1 text-xs font-semibold text-primary transition-colors hover:text-foreground">Browse categories <ArrowRight className="size-3.5" /></a>
          </div>
          <div className="mt-8 flex gap-2 overflow-x-auto pb-2" aria-label="Filter products by category">
            {["All pieces", ...categories.map((item) => item.filter)].map((filter) => (
              <button type="button" key={filter} onClick={() => setCategoryFilter(filter)} className={`shrink-0 border px-3.5 py-2 text-[10px] font-medium transition-colors sm:text-[11px] ${categoryFilter === filter ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background/60 text-muted-foreground hover:border-primary hover:text-primary"}`}>{filter}</button>
            ))}
          </div>

          {catalogState === "loading" ? (
            <div className="flex min-h-[290px] flex-col items-center justify-center gap-3 text-sm text-muted-foreground" aria-live="polite"><LoaderCircle className="size-6 animate-spin text-primary" />Finding the good things…</div>
          ) : catalogState === "error" ? (
            <div className="mt-8 border border-border bg-background px-6 py-12 text-center"><p className="font-serif text-2xl">We couldn’t open the collection</p><p className="mt-3 text-sm text-muted-foreground">{catalogError}</p><Button className="mt-5" onClick={() => { setCatalogState("loading"); void getProducts().then((data) => { setProducts(data); setCatalogState("ready"); }).catch((error: unknown) => { setCatalogError(error instanceof Error ? error.message : "Please try again."); setCatalogState("error"); }); }}>Try again</Button></div>
          ) : visibleProducts.length === 0 ? (
            <div className="mt-8 border border-border bg-background px-5 py-14 text-center sm:py-16">
              <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-gold/70 text-primary"><Sparkles className="size-5" /></span>
              <p className="mt-5 font-serif text-2xl text-foreground">No products found</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Our collection will appear here once products are added to the shop.</p>
              <Button variant="link" className="mt-2 text-primary" onClick={() => setCategoryFilter("All pieces")}>See all pieces</Button>
            </div>
          ) : (
            <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-6">
              {visibleProducts.map((product) => <ProductCard key={product.id} product={product} onAdd={addProductToBag} loading={cartLoading} />)}
            </div>
          )}
          <p className="mt-6 min-h-5 text-center text-xs text-primary" aria-live="polite">{addedMessage}</p>
        </div>
      </section>

      <section id="story" className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-20 lg:px-12 lg:py-28">
        <div className="relative mx-auto w-full max-w-[560px]">
          <div className="absolute -bottom-3 -left-3 z-0 h-[42%] w-[42%] border border-gold/65 sm:-bottom-5 sm:-left-5" />
          <img src="/images/karukaj-beaded.png" alt="Hand-strung beads arranged beside traditional textile" loading="lazy" className="relative z-10 aspect-[1.12] w-full object-cover" />
          <span className="absolute -right-4 top-6 z-20 flex size-[74px] items-center justify-center rounded-full bg-clay text-center font-serif text-[12px] italic leading-tight text-primary-foreground sm:-right-5 sm:size-[88px]">from<br />Dhaka,<br />with love</span>
        </div>
        <div className="lg:py-5">
          <SectionHeading eyebrow="A note from our worktable" title="A little old soul, with a modern heart." />
          <p className="mt-6 text-sm leading-7 text-muted-foreground sm:text-[15px] sm:leading-8">Karukaj means craft — and craft is what brings us home. We’re a small Dhaka studio drawn to the colours, textures and stories woven through Bengali life.</p>
          <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-[15px] sm:leading-8">Every piece begins with a simple idea and takes shape slowly: clay moulded, beads gathered, details finished by hand. We make things meant to be worn, kept and passed along — each one carrying a little of where we come from.</p>
          <a href="#values" className="mt-7 inline-flex items-center gap-3 border-b border-primary/50 pb-2 text-xs font-semibold text-primary transition-all hover:gap-4">More about the way we make <ArrowRight className="size-3.5" /></a>
        </div>
      </section>

      <section id="values" className="bg-brand-ink text-brand-paper">
        <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">A little more to love</p>
              <h2 className="mt-4 max-w-[400px] font-serif text-[34px] font-normal leading-tight sm:text-[42px]">Crafted carefully. Chosen thoughtfully.</h2>
              <p className="mt-4 max-w-[330px] text-sm leading-7 text-brand-paper/70">The lovely details are never an afterthought. They’re the whole point.</p>
            </div>
            <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              {values.map(({ title, text, icon: Icon }, index) => (
                <article key={title} className={`border-t border-brand-paper/20 py-6 ${index > 1 ? "sm:pb-0" : ""}`}>
                  <div className="flex size-9 items-center justify-center rounded-full border border-gold/60 text-gold"><Icon className="size-4" strokeWidth={1.5} /></div>
                  <h3 className="mt-4 font-serif text-[19px] font-normal">{title}</h3>
                  <p className="mt-2 max-w-xs text-xs leading-6 text-brand-paper/65 sm:text-[13px]">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <SectionHeading eyebrow="Words from our little community" title="A space for your stories" description="We’ll share customer notes here as they arrive." />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((review) => (
            <article key={review} className="flex min-h-[140px] flex-col justify-between border border-border bg-brand-paper p-5 sm:min-h-[155px] sm:p-6">
              <div className="flex gap-1" aria-label="No rating yet">{[1, 2, 3, 4, 5].map((star) => <span key={star} className="text-gold/40">☆</span>)}</div>
              <div><p className="font-serif text-lg italic text-muted-foreground">Your story could be here.</p><p className="mt-2 text-[10px] uppercase tracking-[0.13em] text-muted-foreground">No reviews yet</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-5 mb-16 overflow-hidden bg-clay sm:mx-8 lg:mx-auto lg:mb-24 lg:max-w-[1344px]">
        <div className="relative grid min-h-[280px] grid-cols-1 items-center px-6 py-10 sm:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:px-16 lg:py-12">
          <img src="/images/karukaj-gift.png" alt="A handmade jewellery gift wrapped in terracotta ribbon" loading="lazy" className="absolute inset-0 size-full object-cover object-center opacity-30 mix-blend-multiply" />
          <div className="absolute inset-0 bg-clay/80" />
          <div className="relative z-10 max-w-[570px] text-primary-foreground">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/80">For the one who has everything</p>
            <h2 className="mt-3 font-serif text-[34px] font-normal leading-tight sm:text-[43px]">A little something, made just for them.</h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-primary-foreground/80">Custom colours, thoughtful details, a gift that feels like you.</p>
          </div>
          <div className="relative z-10 mt-7 lg:mt-0 lg:justify-self-end">
            <Button asChild size="lg" className="h-12 rounded-sm bg-brand-paper px-6 text-foreground shadow-none hover:bg-background">
              <a href={whatsappUrl("Hi Karukaj Studio, I would love to ask about a custom order.")} target="_blank" rel="noreferrer">Customize your order <ArrowUpRight className="ml-1 size-4" /></a>
            </Button>
          </div>
        </div>
      </section>

      <section id="instagram" className="mx-auto max-w-[1440px] px-5 pb-16 sm:px-8 sm:pb-20 lg:px-12 lg:pb-24">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <SectionHeading eyebrow="From our worktable" title="Little things, lately" description="A glimpse into the pieces we make and love." />
          <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-semibold text-primary transition-colors hover:text-foreground"><Instagram className="size-4" /> Find us on Instagram <ArrowUpRight className="size-3" /></a>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {galleryImages.map((image) => (
            <a key={image.src} href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Visit Karukaj Studio on Instagram" className="group relative aspect-square overflow-hidden bg-secondary">
              <img src={image.src} alt={image.alt} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              <span className="absolute inset-0 flex items-center justify-center bg-foreground/0 text-background transition-colors group-hover:bg-foreground/20"><Instagram className="size-6 opacity-0 transition-opacity group-hover:opacity-100" /></span>
            </a>
          ))}
        </div>
      </section>

      <footer id="contact" className="border-t border-border bg-brand-paper">
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-14 lg:px-12">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.1fr_0.75fr_1.15fr] lg:gap-14">
            <div>
              <a href="#home" className="inline-block font-serif text-[24px] text-foreground">karukaj studio</a>
              <p className="mt-3 max-w-xs text-xs leading-6 text-muted-foreground">Handmade keepsakes inspired by the colours, craft and everyday poetry of Bengal.</p>
              <p className="mt-4 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Dhaka, Bangladesh</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">Explore</p>
              <div className="mt-4 flex flex-col items-start gap-3 text-xs text-muted-foreground">
                <a href="#shop" className="transition-colors hover:text-primary">Shop the collection</a>
                <a href="#story" className="transition-colors hover:text-primary">Our story</a>
                <a href="#instagram" className="transition-colors hover:text-primary">Instagram gallery</a>
                <a href={whatsappUrl("Hi Karukaj Studio, I have a question.")} target="_blank" rel="noreferrer" className="transition-colors hover:text-primary">Get in touch</a>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">A little letter from us</p>
              <p className="mt-3 text-xs leading-6 text-muted-foreground">New pieces, small studio stories, and lovely things we think you’ll like.</p>
              <form className="mt-4 flex max-w-[450px] border-b border-foreground/30 pb-2" onSubmit={subscribe} noValidate>
                <label className="sr-only" htmlFor="newsletter-email">Email address</label>
                <input id="newsletter-email" type="email" value={newsletterEmail} onChange={(event) => { setNewsletterEmail(event.target.value); setNewsletterStatus("idle"); setNewsletterMessage(""); }} maxLength={254} placeholder="Your email address" className="min-w-0 flex-1 bg-transparent py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/80" aria-describedby="newsletter-status" />
                <Button type="submit" variant="ghost" size="icon" aria-label="Join the newsletter" className="size-9 text-primary"><ArrowRight className="size-4" /></Button>
              </form>
              <p id="newsletter-status" aria-live="polite" className={`mt-2 min-h-4 text-[11px] ${newsletterStatus === "error" ? "text-destructive" : newsletterStatus === "success" ? "text-primary" : "text-muted-foreground"}`}>{newsletterMessage}</p>
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-border pt-5 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Karukaj Studio. Made with care in Dhaka.</p>
            <p>Every piece is a little one of a kind.</p>
          </div>
        </div>
      </footer>

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent className="flex h-full w-full flex-col sm:max-w-[440px]">
          <SheetHeader className="border-b border-border pb-4 text-left">
            <SheetTitle className="font-serif text-2xl font-normal">Your little bag <span className="ml-1 text-primary">({itemCount})</span></SheetTitle>
            <SheetDescription>{itemCount ? "Lovely things, gathered together." : "Nothing in here just yet."}</SheetDescription>
          </SheetHeader>
          {cartError && <p className="mt-3 text-sm text-destructive" role="alert">{cartError}</p>}
          <div className="min-h-0 flex-1 overflow-y-auto py-4">
            {cartItems.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center pb-12 text-center">
                <span className="flex size-14 items-center justify-center rounded-full border border-gold/70 text-primary"><ShoppingBag className="size-6" strokeWidth={1.4} /></span>
                <p className="mt-5 font-serif text-xl">A little room for something lovely.</p>
                <p className="mt-2 text-sm text-muted-foreground">Your bag is waiting for its first handmade find.</p>
                <Button className="mt-5" onClick={() => { setCartOpen(false); document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }); }}>Explore the collection</Button>
              </div>
            ) : (
              <div className="space-y-5">
                {cartItems.map((item) => (
                  <article key={item.variant.id} className="flex gap-4 border-b border-border pb-5">
                    <img src={item.product.images.edges[0]?.node.url ?? "/images/karukaj-editorial-hero.png"} alt={item.product.images.edges[0]?.node.altText ?? item.product.title} className="size-[86px] shrink-0 object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2"><Link to="/product/$handle" params={{ handle: item.product.handle }} className="font-serif text-[16px] leading-snug hover:text-primary">{item.product.title}</Link><Button variant="ghost" size="icon" className="-mr-2 -mt-2 size-8 shrink-0 text-muted-foreground" aria-label={`Remove ${item.product.title}`} onClick={() => void removeItem(item.variant.id)}><X className="size-4" /></Button></div>
                      <p className="mt-1 text-[10px] text-muted-foreground">{item.variant.title !== "Default Title" ? item.variant.title : "Handmade with care"}</p>
                      <div className="mt-3 flex items-center justify-between"><span className="text-xs font-semibold">{formatPrice(item.variant.price.amount, item.variant.price.currencyCode)}</span><div className="flex items-center border border-border"><Button variant="ghost" size="icon" aria-label={`Decrease ${item.product.title} quantity`} className="size-7" onClick={() => void updateQuantity(item.variant.id, item.quantity - 1)}><Minus className="size-3" /></Button><span className="w-6 text-center text-[11px]">{item.quantity}</span><Button variant="ghost" size="icon" aria-label={`Increase ${item.product.title} quantity`} className="size-7" onClick={() => void updateQuantity(item.variant.id, item.quantity + 1)}><Plus className="size-3" /></Button></div></div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
          {cartItems.length > 0 && <div className="border-t border-border pt-4"><div className="mb-4 flex items-center justify-between"><span className="font-serif text-lg">Subtotal</span><span className="font-semibold">{formatPrice(String(totalPrice), cartItems[0]?.variant.price.currencyCode ?? "BDT")}</span></div><p className="mb-4 text-[11px] leading-5 text-muted-foreground">Shipping is calculated at checkout.</p><Button className="h-12 w-full rounded-sm" disabled={!checkoutUrl || cartLoading} onClick={() => { if (checkoutUrl) window.open(checkoutUrl, "_blank", "noopener,noreferrer"); }}>{cartLoading ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : null}Continue to checkout <ArrowUpRight className="ml-1 size-4" /></Button></div>}
        </SheetContent>
      </Sheet>

      {activeVariant && <span className="sr-only" aria-live="polite">Selected {activeVariant.title}</span>}
    </main>
  );
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.19em] text-primary sm:text-[11px]">{eyebrow}</p>
      <h2 className="mt-3 max-w-[660px] font-serif text-[31px] font-normal leading-tight text-foreground sm:text-[39px] lg:text-[43px]">{title}</h2>
      {description && <p className="mt-3 max-w-[490px] text-xs leading-6 text-muted-foreground sm:text-sm">{description}</p>}
    </div>
  );
}

function ProductCard({ product, onAdd, loading }: { product: ShopifyProduct; onAdd: (product: ShopifyProduct, variant?: ShopifyVariant) => void; loading: boolean }) {
  const image = product.images.edges[0]?.node;
  const variant = product.variants.edges.find((edge) => edge.node.availableForSale)?.node;
  const price = variant?.price ?? product.priceRange.minVariantPrice;
  return (
    <article className="group min-w-0">
      <Link to="/product/$handle" params={{ handle: product.handle }} className="relative block aspect-[0.86] overflow-hidden bg-secondary" aria-label={`View ${product.title}`}>
        {image ? <img src={image.url} alt={image.altText ?? product.title} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" /> : <div className="flex size-full items-center justify-center"><Sparkles className="size-9 text-muted-foreground/30" /></div>}
        <span className="absolute left-2.5 top-2.5 border border-background/60 bg-background/90 px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.14em] text-foreground sm:left-3 sm:top-3 sm:px-2.5 sm:text-[9px]">Handmade</span>
      </Link>
      <div className="pt-3">
        <Link to="/product/$handle" params={{ handle: product.handle }} className="line-clamp-1 font-serif text-[15px] leading-snug text-foreground transition-colors hover:text-primary sm:text-[17px]">{product.title}</Link>
        <div className="mt-1.5 flex items-center justify-between gap-2"><p className="text-xs font-semibold text-foreground sm:text-[13px]">{formatPrice(price.amount, price.currencyCode)}</p><p className="hidden text-[9px] text-muted-foreground sm:block">Small-batch & handmade</p></div>
        <Button type="button" variant="outline" className="mt-3 h-9 w-full rounded-sm border-border bg-transparent px-2 text-[10px] font-medium text-foreground shadow-none transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground sm:text-xs" onClick={() => onAdd(product, variant)} disabled={loading || !variant}>{loading ? <LoaderCircle className="size-3.5 animate-spin" /> : <><Plus className="size-3.5" /> Add to bag</>}</Button>
      </div>
    </article>
  );
}