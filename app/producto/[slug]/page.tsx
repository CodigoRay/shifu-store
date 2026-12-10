"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getProductContent, getProductImage } from "@/lib/product-content";

type Currency = "USD" | "COP" | "MXN";
type ProductVariant = {
  id: string;
  product_id: string;
  sku: string;
  size: string | null;
  color: string | null;
  color_hex: string | null;
  price_adjustment: number | string;
  available_stock: number;
};

type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  priceUSD: number;
  compareAtPriceUSD: number | null;
  imageUrl: string | null;
};

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  category: string | null;
  price_usd: number | string;
  compare_at_price_usd: number | string | null;
  image_url: string | null;
};

const CART_STORAGE_KEY = "shifu-store-cart-v3-variants";
const rates: Record<Currency, number> = { USD: 1, COP: 4000, MXN: 17 };

function formatMoney(priceUSD: number, currency: Currency) {
  return new Intl.NumberFormat(
    currency === "USD" ? "en-US" : currency === "COP" ? "es-CO" : "es-MX",
    {
      style: "currency",
      currency,
      minimumFractionDigits: currency === "USD" ? 2 : 0,
      maximumFractionDigits: currency === "USD" ? 2 : 0,
    },
  ).format(priceUSD * rates[currency]);
}

function variantLabel(variant: ProductVariant) {
  return [variant.size, variant.color].filter(Boolean).join(" · ") || variant.sku;
}
function colorHex(variant: ProductVariant): string {
  if (variant.color_hex && /^#[0-9a-f]{6}$/i.test(variant.color_hex)) return variant.color_hex;
  const value = (variant.color ?? "").toLowerCase();
  if (value.includes("crema") || value.includes("cream") || value.includes("beige")) return "#e8e0d3";
  if (value.includes("gris") || value.includes("gray") || value.includes("grey")) return "#777777";
  if (value.includes("lila") || value.includes("morado") || value.includes("purple")) return "#cdb7f6";
  if (value.includes("blanco") || value.includes("white")) return "#ffffff";
  return "#171717";
}

function colorImageFilter(variant?: ProductVariant): string | undefined {
  const value = (variant?.color ?? "").toLowerCase();
  if (!value) return undefined;
  if (value.includes("negro") || value.includes("black")) return "grayscale(1) brightness(.42) contrast(1.15)";
  if (value.includes("crema") || value.includes("cream") || value.includes("beige")) return "sepia(.22) saturate(.72) brightness(1.12)";
  if (value.includes("gris") || value.includes("gray") || value.includes("grey")) return "grayscale(1) brightness(.82)";
  if (value.includes("blanco") || value.includes("white")) return "grayscale(1) brightness(1.7)";
  return undefined;
}


export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug;

  const [product, setProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [variantError, setVariantError] = useState("");
  const [added, setAdded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadProduct() {
      setLoading(true);
      setImageFailed(false);
      setProduct(null);
      setVariants([]);
      setSelectedVariantId("");
      setError("");
      setVariantError("");

      try {
        const supabase = createClient();
        const { data, error: productError } = await supabase
          .from("products")
          .select("id, slug, name, category, price_usd, compare_at_price_usd, image_url")
          .eq("slug", slug)
          .eq("active", true)
          .maybeSingle();

        if (productError) throw productError;
        if (!data) {
          if (mounted) setProduct(null);
          return;
        }

        const row = data as ProductRow;
        const nextProduct: Product = {
          id: row.id,
          slug: row.slug,
          name: row.name,
          category: (row.category ?? "ACCESORIOS").toUpperCase(),
          priceUSD: Number(row.price_usd),
          compareAtPriceUSD: row.compare_at_price_usd == null ? null : Number(row.compare_at_price_usd),
          imageUrl: row.image_url,
        };

        const { data: variantData, error: inventoryError } = await supabase
          .from("active_product_variants")
          .select("id, product_id, sku, size, color, color_hex, price_adjustment, available_stock")
          .eq("product_id", row.id)
          .eq("active", true)
          .order("created_at", { ascending: true });

        if (!mounted) return;

        if (inventoryError) {
          setVariants([]);
          setVariantError("No pudimos consultar el inventario en este momento.");
        } else {
          const nextVariants = (variantData ?? []) as ProductVariant[];
          setVariants(nextVariants);
          const preferred = nextVariants.find((item) => item.available_stock > 0) ?? nextVariants[0];
          setSelectedVariantId(preferred?.id ?? "");
        }

        setProduct(nextProduct);
      } catch (loadError) {
        console.error("Error cargando ficha de producto:", loadError);
        if (mounted) setError("No pudimos cargar este producto. Intenta de nuevo en unos momentos.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    if (slug) void loadProduct();
    return () => { mounted = false; };
  }, [slug]);

  const selectedVariant = variants.find((variant) => variant.id === selectedVariantId) ?? null;
  const selectedColor = selectedVariant?.color ?? variants.find((variant) => variant.available_stock > 0)?.color ?? null;
  const colorOptions = [...new Map(variants.filter((variant) => variant.color).map((variant) => [variant.color!.toLowerCase(), variant])).values()];
  const variantsForSelectedColor = selectedColor ? variants.filter((variant) => variant.color?.toLowerCase() === selectedColor.toLowerCase()) : variants;
  const unitPriceUSD = product ? product.priceUSD + Number(selectedVariant?.price_adjustment ?? 0) : 0;
  const isDigital = product?.category === "EBOOKS";
  const contentData = useMemo(
    () => product ? getProductContent({ slug: product.slug, category: product.category, name: product.name }) : null,
    [product],
  );
  const imageUrl = product ? getProductImage(product) : null;
  const salePercent = product?.compareAtPriceUSD && product.compareAtPriceUSD > product.priceUSD
    ? Math.round((1 - product.priceUSD / product.compareAtPriceUSD) * 100)
    : 0;
  const inStock = Boolean(selectedVariant && selectedVariant.available_stock > 0);

  function addToCart() {
    if (!product || !selectedVariant) return;

    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      const current = parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : {};
      const currentQuantityValue = Number(current[selectedVariant.id] ?? 0);
      const currentQuantity = Number.isInteger(currentQuantityValue) && currentQuantityValue > 0
        ? currentQuantityValue
        : 0;

      const quantityLimit = Math.min(selectedVariant.available_stock, 20);
      if (currentQuantity >= quantityLimit) {
        setError("Ya alcanzaste el límite de unidades permitido para esta variante.");
        return;
      }

      const next = { ...current, [selectedVariant.id]: currentQuantity + 1 };
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
      setAdded(true);
      window.setTimeout(() => router.push("/#productos"), 550);
    } catch (storageError) {
      console.error("No se pudo actualizar el carrito:", storageError);
      setError("No pudimos guardar el producto en el carrito. Comprueba la configuración de tu navegador.");
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-6 text-center">
        <p className="text-sm text-black/60">Cargando producto de Shifu Store…</p>
      </main>
    );
  }

  if (error && !product) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] px-6 text-center">
        <p className="text-sm text-red-700">{error}</p>
        <Link href="/" className="mt-5 bg-black px-6 py-3 text-xs font-bold text-white">VOLVER A LA TIENDA</Link>
      </main>
    );
  }

  if (!product || !contentData) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] px-6 text-center">
        <p className="text-[10px] font-bold tracking-[0.25em] text-[#7555b5]">SHIFU CLUB</p>
        <h1 className="mt-3 text-2xl font-black">Producto no disponible</h1>
        <p className="mt-2 text-sm text-black/60">Puede que haya sido retirado temporalmente del catálogo.</p>
        <Link href="/#productos" className="mt-6 bg-black px-6 py-3 text-xs font-bold text-white">VOLVER A LA TIENDA</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] text-[#171717]">
      <div className="bg-[#d8c4ff] px-4 py-2 text-center text-[9px] font-bold tracking-[0.16em]">
        SHIFU CLUB · FANS PARA FANS · ENVÍOS INTERNACIONALES
      </div>

      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 px-5 py-5 md:px-10">
        <Link href="/" className="text-xl font-black tracking-tight">SHIFU<span className="font-light"> CLUB ✳</span></Link>
        <nav className="flex items-center gap-5 text-[10px] font-semibold tracking-wider">
          <Link href="/#coleccion" className="hover:text-[#7555b5]">COLECCIONES</Link>
          <Link href="/#productos" className="hover:text-[#7555b5]">TIENDA</Link>
        </nav>
        <label className="flex items-center gap-2 border-l border-black/15 pl-4 text-xs">
          <span className="sr-only">Seleccionar moneda</span>
          <select value={currency} onChange={(event) => setCurrency(event.target.value as Currency)} className="bg-transparent py-2 font-semibold outline-none" aria-label="Seleccionar moneda">
            <option value="USD">USD $</option>
            <option value="COP">COP $</option>
            <option value="MXN">MXN $</option>
          </select>
        </label>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-5 md:px-10 md:py-8">
        <div className="mb-6 text-[10px] font-semibold tracking-wider text-black/45">
          <Link href="/" className="hover:text-[#7555b5]">INICIO</Link>
          <span className="mx-2">/</span>
          <Link href="/#productos" className="hover:text-[#7555b5]">PRODUCTOS</Link>
          <span className="mx-2">/</span>
          <span className="text-black/75">{product.name}</span>
        </div>

        <section className="grid gap-8 md:grid-cols-[1.05fr_0.95fr] md:gap-14">
          <div>
            <div className={"relative flex aspect-[4/5] items-center justify-center overflow-hidden " + (isDigital ? "bg-[#e9e3d9] p-8" : "bg-[#e8e7e5]")}>
              {imageUrl && !imageFailed ? (
                <img
                  src={imageUrl}
                  alt={product.name}
                  onError={() => setImageFailed(true)}
                  className={"h-full w-full " + (isDigital ? "object-contain" : "object-cover")}
                  style={{ filter: isDigital ? undefined : colorImageFilter(selectedVariant ?? undefined) }}
                  fetchPriority="high"
                />
              ) : isDigital ? (
                <div className="flex h-[82%] w-[72%] flex-col items-center justify-between bg-[#171717] px-5 py-8 text-center text-white shadow-2xl">
                  <span className="text-[9px] font-bold tracking-[0.2em] text-[#d8c4ff]">SHIFU STORE · EBOOK</span>
                  <span className="text-2xl text-[#d8c4ff]">✳</span>
                  <span className="text-2xl font-black leading-tight">{product.name}</span>
                  <span className="text-[9px] font-bold tracking-widest text-white/60">MENTALIDAD · DISCIPLINA</span>
                </div>
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#e9e3d9] p-5">
                  <svg viewBox="0 0 400 450" role="img" aria-label="Camiseta negra de referencia con emblema Shifu" className="h-full w-full drop-shadow-2xl">
                    <path d="M145 65 L103 87 L56 169 L111 203 L142 158 L142 382 L258 382 L258 158 L289 203 L344 169 L297 87 L255 65 C242 86 222 98 200 98 C178 98 158 86 145 65 Z" fill="#171717"/>
                    <path d="M145 65 C158 86 178 98 200 98 C222 98 242 86 255 65" fill="none" stroke="#393939" strokeWidth="8"/>
                    <path d="M200 181 L200 226 M177 203 L223 203 M184 187 L216 219 M216 187 L184 219" stroke="#fff" strokeWidth="5" strokeLinecap="round"/>
                    <path d="M142 382 L258 382" stroke="#393939" strokeWidth="4"/>
                  </svg>
                </div>
              )}
              <span className="absolute left-4 top-4 bg-[#d8c4ff] px-3 py-2 text-[9px] font-bold tracking-wider">
                {salePercent > 0 ? "OFERTA ESPECIAL" : product.category}
              </span>
            </div>
            <p className="mt-2 text-[9px] leading-4 text-black/45">
              {isDigital ? "Portada del material digital." : product.imageUrl ? "Fotografía del producto." : "Imagen de referencia generada para la presentación; el producto físico puede tener variaciones."}
            </p>
          </div>

          <div className="flex flex-col py-1">
            <p className="text-[10px] font-bold tracking-[0.25em] text-[#7555b5]">{product.category}</p>
            <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight md:text-5xl">{product.name}</h1>
            <p className="mt-3 text-sm leading-6 text-black/60">{contentData.tagline}</p>

            <div className="mt-6 flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-black">{formatMoney(unitPriceUSD, currency)}</span>
              {product.compareAtPriceUSD && product.compareAtPriceUSD > product.priceUSD && (
                <span className="text-sm text-black/40 line-through">{formatMoney(product.compareAtPriceUSD, currency)}</span>
              )}
            </div>
            {salePercent > 0 && (
              <p className="mt-2 text-[10px] font-bold tracking-wider text-[#7555b5]">OFERTA DE LANZAMIENTO · AHORRAS {salePercent}%</p>
            )}

            {isDigital ? (
              <div className="mt-6 border border-[#7555b5]/25 bg-[#f7f2ff] px-4 py-4 text-xs font-semibold text-[#60458f]">
                PDF descargable · Entrega digital por correo · Sin costo de envío
              </div>
            ) : (
              <div className="mt-7 space-y-5">
                <div>
                  <p className="mb-3 text-[10px] font-bold tracking-wider text-black/60">COLOR: <span className="font-medium text-black">{selectedColor ?? "No disponible"}</span></p>
                  {colorOptions.length > 0 ? (
                    <div className="flex flex-wrap gap-3" aria-label="Colores disponibles">
                      {colorOptions.map((option) => {
                        const active = selectedColor?.toLowerCase() === option.color?.toLowerCase();
                        const available = variants.some((variant) => variant.color?.toLowerCase() === option.color?.toLowerCase() && variant.available_stock > 0);
                        return (
                          <button
                            key={option.color}
                            type="button"
                            title={option.color ?? "Color"}
                            aria-label={`Seleccionar color ${option.color}`}
                            aria-pressed={active}
                            disabled={!available}
                            onClick={() => {
                              const choices = variants.filter((variant) => variant.color?.toLowerCase() === option.color?.toLowerCase());
                              const nextVariant = choices.find((variant) => variant.size === selectedVariant?.size && variant.available_stock > 0)
                                ?? choices.find((variant) => variant.available_stock > 0)
                                ?? choices[0];
                              if (nextVariant) {
                                setSelectedVariantId(nextVariant.id);
                                setError("");
                              }
                            }}
                            className={`h-8 w-8 rounded-full border transition ${active ? "ring-2 ring-[#7555b5] ring-offset-2" : "border-black/20"} ${available ? "" : "opacity-30"}`}
                            style={{ backgroundColor: colorHex(option) }}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-black/50">No hay colores configurados para este producto.</p>
                  )}
                </div>

                <div>
                  <label htmlFor="product-variant" className="mb-2 block text-[10px] font-bold tracking-wider text-black/60">TALLA / VARIANTE</label>
                  <select
                    id="product-variant"
                    value={selectedVariantId}
                    onChange={(event) => { setSelectedVariantId(event.target.value); setError(""); }}
                    disabled={variants.length === 0}
                    className="w-full border border-black/20 bg-white px-4 py-4 text-sm outline-none focus:border-[#7555b5] disabled:bg-black/5"
                  >
                    {variants.length === 0 ? <option value="">Inventario por configurar</option> : variantsForSelectedColor.map((variant) => (
                      <option key={variant.id} value={variant.id} disabled={variant.available_stock <= 0}>
                        {variant.size ?? variantLabel(variant)} — {variant.available_stock > 0 ? variant.available_stock + " disponibles" : "Agotado"}
                      </option>
                    ))}
                  </select>
                  {selectedVariant && (
                    <p className="mt-2 text-[10px] text-black/50">
                      {inStock ? selectedVariant.available_stock + " unidades disponibles" : "Esta variante está agotada"}
                    </p>
                  )}
                </div>
              </div>
            )}

            {variantError && <p role="status" className="mt-4 text-xs text-amber-800">{variantError}</p>}
            {error && product && <p role="alert" className="mt-4 text-xs text-red-700">{error}</p>}

            <button
              type="button"
              onClick={addToCart}
              disabled={!selectedVariant || !inStock}
              className={"mt-7 w-full px-5 py-4 text-[11px] font-bold tracking-[0.16em] text-white transition disabled:cursor-not-allowed disabled:bg-black/30 " + (added ? "bg-[#7555b5]" : "bg-[#171717] hover:bg-[#7555b5]")}
            >
              {added ? "AÑADIDO · VOLVIENDO A LA TIENDA ✓" : "AÑADIR AL CARRITO +"}
            </button>
            <p className="mt-3 text-[10px] leading-5 text-black/45">
              {isDigital ? "El enlace de descarga se envía después de confirmar el pago." : "El costo y tiempo de envío se calculan durante el checkout."}
            </p>
          </div>
        </section>

        <section className="mt-16 grid gap-10 border-t border-black/10 pt-10 md:grid-cols-[1fr_0.8fr]">
          <div>
            <p className="text-[10px] font-bold tracking-[0.25em] text-[#7555b5]">DETALLES</p>
            <h2 className="mt-2 text-2xl font-black">Sobre este producto</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-black/65">{contentData.description}</p>
            <ul className="mt-6 space-y-3">
              {contentData.highlights.map((highlight) => (
                <li key={highlight} className="flex items-start gap-3 text-sm leading-6 text-black/70">
                  <span className="mt-0.5 text-[#7555b5]">✳</span>
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 border-l-2 border-[#d8c4ff] pl-4 text-xs leading-5 text-black/50">{contentData.note}</p>
          </div>

          <aside className="bg-[#eae5df] p-6 md:p-8">
            <p className="text-[10px] font-bold tracking-[0.25em] text-[#7555b5]">COMPRA CON CONFIANZA</p>
            <h2 className="mt-3 text-xl font-black">Detalles de entrega</h2>
            <div className="mt-5 space-y-4 text-sm leading-6 text-black/65">
              <div>
                <p className="font-bold text-black">Pago seguro</p>
                <p>El checkout confirma el pago antes de registrar la compra.</p>
              </div>
              <div>
                <p className="font-bold text-black">{isDigital ? "Entrega digital" : "Envío del pedido"}</p>
                <p>{isDigital ? "El enlace seguro del PDF se envía al correo indicado en el checkout." : "Los datos de destino y el valor de envío se solicitan durante el checkout."}</p>
              </div>
              <div>
                <p className="font-bold text-black">Ayuda</p>
                <p>Conserva el correo de confirmación y el número de pedido para cualquier consulta.</p>
              </div>
            </div>
          </aside>
        </section>

        {product.slug === "camiseta-dojo-oversize" ? (
          <section className="mt-16 border-t border-black/10 pt-10">
            <div className="max-w-2xl">
              <p className="text-[10px] font-bold tracking-[0.25em] text-[#7555b5]">COMUNIDAD SHIFU</p>
              <h2 className="mt-2 text-2xl font-black">Comentario de ejemplo</h2>
              <p className="mt-2 text-xs leading-5 text-black/55">
                Esta tarjeta es una muestra visual de cómo podría verse una reseña. No corresponde a una compra ni a un cliente real.
              </p>
            </div>
            <article className="mt-5 max-w-2xl border border-black/10 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-2xl tracking-[0.16em] text-[#b58a37]" aria-label="Cinco estrellas de ejemplo, no una calificación real">★★★★★</p>
                <span className="bg-[#f7f2ff] px-3 py-2 text-[9px] font-bold tracking-wider text-[#60458f]">5 ESTRELLAS · EJEMPLO</span>
              </div>
              <p className="mt-4 text-base font-semibold leading-7 text-black/80">
                “El diseño minimalista y el emblema Shifu le dan una identidad especial. El corte oversize aporta un estilo urbano, cómodo y fácil de combinar”.
              </p>
              <p className="mt-4 border-t border-black/10 pt-3 text-[9px] font-bold tracking-[0.18em] text-[#7555b5]">
                TEXTO ILUSTRATIVO · NO ES UNA RESEÑA DE COMPRADOR
              </p>
            </article>
          </section>
        ) : product.slug === "reconstruye-tu-mente" ? (
          <section className="mt-16 border-t border-black/10 pt-10">
            <div className="max-w-2xl">
              <p className="text-[10px] font-bold tracking-[0.25em] text-[#7555b5]">RECONSTRUYE TU MENTE</p>
              <h2 className="mt-2 text-2xl font-black md:text-3xl">Comentarios de ejemplo</h2>
              <p className="mt-3 text-sm leading-6 text-black/55">
                Tres comentarios ilustrativos inspirados en los temas y recursos de esta guía.
              </p>
              <p className="mt-3 inline-flex border border-[#7555b5]/20 bg-[#f7f2ff] px-3 py-2 text-[10px] font-semibold text-[#60458f]">
                5 estrellas · ejemplos visuales, no calificaciones de compradores
              </p>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-3">
              <article className="overflow-hidden border border-black/10 bg-white shadow-sm">
                <div className="relative h-44 overflow-hidden bg-[#eae5df]">
                  <img
                    src="https://images.unsplash.com/photo-1743385779312-73ea241025d8?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=1100"
                    alt="Cuaderno y bolígrafos sobre un escritorio, fotografía ilustrativa"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 bg-[#d8c4ff] px-2 py-1 text-[9px] font-bold tracking-wider text-[#171717]">REFLEXIÓN</span>
                </div>
                <div className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xl tracking-[0.12em] text-[#b58a37]" aria-label="Cinco estrellas de ejemplo">★★★★★</span>
                    <span className="bg-[#fff5d9] px-2 py-1 text-[8px] font-bold tracking-wider text-[#805b16]">5 ESTRELLAS · EJEMPLO</span>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-black/75">
                    “Me gusta que no se queda en frases motivacionales: invita a reflexionar sobre las heridas, la identidad y la persona que uno quiere construir”.
                  </p>
                  <p className="mt-4 border-t border-black/10 pt-3 text-[9px] font-bold tracking-[0.14em] text-[#7555b5]">
                    COMENTARIO ILUSTRATIVO · NO ES DE UN COMPRADOR REAL
                  </p>
                </div>
              </article>

              <article className="overflow-hidden border border-black/10 bg-white shadow-sm">
                <div className="relative h-44 overflow-hidden bg-[#eae5df]">
                  <img
                    src="https://images.unsplash.com/photo-1677132537789-7df7e19efac0?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=1100"
                    alt="Sendero de montaña al amanecer, fotografía ilustrativa de progreso"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 bg-[#d8c4ff] px-2 py-1 text-[9px] font-bold tracking-wider text-[#171717]">30 DÍAS</span>
                </div>
                <div className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xl tracking-[0.12em] text-[#b58a37]" aria-label="Cinco estrellas de ejemplo">★★★★★</span>
                    <span className="bg-[#fff5d9] px-2 py-1 text-[8px] font-bold tracking-wider text-[#805b16]">5 ESTRELLAS · EJEMPLO</span>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-black/75">
                    “El programa de 30 días me parece una forma clara de llevar las ideas a la práctica y trabajar la disciplina paso a paso”.
                  </p>
                  <p className="mt-4 border-t border-black/10 pt-3 text-[9px] font-bold tracking-[0.14em] text-[#7555b5]">
                    COMENTARIO ILUSTRATIVO · NO ES DE UN COMPRADOR REAL
                  </p>
                </div>
              </article>

              <article className="overflow-hidden border border-black/10 bg-white shadow-sm">
                <div className="relative h-44 overflow-hidden bg-[#eae5df]">
                  <img
                    src="https://images.unsplash.com/photo-1769794371055-54436b54577e?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=1100"
                    alt="Libros y apuntes en un espacio de estudio, fotografía ilustrativa"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 bg-[#d8c4ff] px-2 py-1 text-[9px] font-bold tracking-wider text-[#171717]">EJERCICIOS Y BONOS</span>
                </div>
                <div className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xl tracking-[0.12em] text-[#b58a37]" aria-label="Cinco estrellas de ejemplo">★★★★★</span>
                    <span className="bg-[#fff5d9] px-2 py-1 text-[8px] font-bold tracking-wider text-[#805b16]">5 ESTRELLAS · EJEMPLO</span>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-black/75">
                    “Me parece completo que reúna ejercicios y cinco recursos complementarios para trabajar el propósito y construir hábitos con más intención”.
                  </p>
                  <p className="mt-4 border-t border-black/10 pt-3 text-[9px] font-bold tracking-[0.14em] text-[#7555b5]">
                    COMENTARIO ILUSTRATIVO · NO ES DE UN COMPRADOR REAL
                  </p>
                </div>
              </article>
            </div>
            <p className="mt-4 text-[9px] leading-4 text-black/40">
              Las estrellas y los textos son ejemplos de presentación. Las fotografías son ilustrativas y no representan compradores ni experiencias de compra reales.
            </p>
          </section>
        ) : (
          <section className="mt-16 border-t border-black/10 pt-10">
            <p className="text-[10px] font-bold tracking-[0.25em] text-[#7555b5]">COMUNIDAD SHIFU</p>
            <h2 className="mt-2 text-2xl font-black">Opiniones de compradores</h2>
            <div className="mt-5 border border-black/10 bg-white px-5 py-7">
              <p className="text-sm font-bold">Todavía no hay opiniones</p>
              <p className="mt-1 text-xs leading-5 text-black/55">Cuando lleguen las primeras compras, aquí mostraremos las reseñas reales de la comunidad.</p>
            </div>
          </section>
        )}

        <div className="mt-14 border-t border-black/10 pt-7">
          <Link href="/#productos" className="text-[10px] font-bold tracking-wider hover:text-[#7555b5]">← SEGUIR EXPLORANDO LA TIENDA</Link>
        </div>
      </div>

      <footer className="bg-[#191919] px-6 py-10 text-white md:px-10">
        <div className="flex flex-col justify-between gap-4 md:flex-row">
          <div>
            <p className="text-xl font-black">SHIFU<span className="font-light"> CLUB ✳</span></p>
            <p className="mt-2 text-xs text-white/60">Fans para fans. Una comunidad, una identidad.</p>
          </div>
          <p className="text-xs text-white/50">USD · COP · MXN · Shifu Store 2026</p>
        </div>
      </footer>
    </main>
  );
}
