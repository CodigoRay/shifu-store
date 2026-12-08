import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "digital-products";
const MAX_PDF_BYTES = 4 * 1024 * 1024;

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Falta configurar Supabase en el servidor.");
  return createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}

export async function POST(request: NextRequest) {
  if (!isAdminAuthenticated(request)) return NextResponse.json({ error: "No autorizado. Inicia sesión en el panel administrativo." }, { status: 401 });

  let productId = "";
  let variantId = "";
  let storagePath = "";
  const db = adminDb();

  try {
    const form = await request.formData();
    const name = String(form.get("name") || "").trim().slice(0, 120);
    const priceUsd = Number(form.get("priceUsd"));
    const compareAtPriceUsd = Number(form.get("compareAtPriceUsd"));
    const file = form.get("pdf");

    if (name.length < 4) return NextResponse.json({ error: "Escribe un título válido para el ebook." }, { status: 400 });
    if (!Number.isFinite(priceUsd) || priceUsd <= 0 || priceUsd > 10000) return NextResponse.json({ error: "El precio promocional debe ser mayor que cero y no superar US$10.000." }, { status: 400 });
    if (!Number.isFinite(compareAtPriceUsd) || compareAtPriceUsd <= priceUsd || compareAtPriceUsd > 10000) return NextResponse.json({ error: "El precio anterior debe ser mayor que el precio promocional." }, { status: 400 });
    if (!(file instanceof File) || !file.size || file.size > MAX_PDF_BYTES ||
      (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf"))) {
      return NextResponse.json({ error: "Adjunta un PDF válido de hasta 4 MB." }, { status: 400 });
    }

    const pdfBytes = Buffer.from(await file.arrayBuffer());
    if (pdfBytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json({ error: "El archivo seleccionado no parece ser un PDF válido." }, { status: 400 });
    }

    const slug = slugify(name);
    if (!slug) return NextResponse.json({ error: "No se pudo generar el identificador del ebook." }, { status: 400 });

    const { data: existing, error: existingError } = await db.from("products").select("id").eq("slug", slug).maybeSingle();
    if (existingError) throw new Error("No se pudo comprobar si el ebook ya existe. Asegúrate de ejecutar la migración 005.");
    if (existing) return NextResponse.json({ error: "Ya existe un producto con ese título o identificador." }, { status: 409 });

    const { data: product, error: productError } = await db.from("products").insert({
      slug, name, category: "EBOOKS", price_usd: priceUsd,
      compare_at_price_usd: compareAtPriceUsd, image_url: null, active: false,
    }).select("id,slug,name").single();
    if (productError || !product) throw new Error("No se pudo crear el registro del ebook.");

    productId = product.id;
    storagePath = productId + "/" + slug + ".pdf";
    const upload = await db.storage.from(BUCKET).upload(storagePath, pdfBytes, {
      contentType: "application/pdf", upsert: false,
    });
    if (upload.error) throw new Error("No se pudo guardar el PDF. Verifica que aplicaste la migración 005 en Supabase.");

    const { error: fileUpdateError } = await db.from("products").update({ digital_file_path: storagePath }).eq("id", productId);
    if (fileUpdateError) throw new Error("El PDF se subió, pero no se pudo asociar al producto.");

    const sku = "EBOOK-" + slug.toUpperCase().replace(/[^A-Z0-9-]/g, "-").slice(0, 60) + "-PDF";
    const { data: variant, error: variantError } = await db.from("product_variants").insert({
      product_id: productId, sku, size: "PDF", color: "Digital", color_hex: "#7555b5",
      price_adjustment: 0, stock_on_hand: 0, reserved_quantity: 0, active: true,
    }).select("id").single();
    if (variantError || !variant) throw new Error("El PDF está guardado, pero no se pudo crear la variante digital.");

    variantId = variant.id;
    const { error: stockError } = await db.rpc("adjust_variant_stock", {
      p_variant_id: variantId, p_delta: 10000,
      p_reason: "Licencias digitales iniciales", p_movement_type: "opening",
    });
    if (stockError) throw new Error("El ebook se creó, pero no se pudo habilitar su inventario digital.");

    const { error: activateError } = await db.from("products").update({ active: true }).eq("id", productId);
    if (activateError) throw new Error("El ebook se guardó, pero no se pudo activar en la tienda.");

    return NextResponse.json({ ok: true, product: { id: productId, slug, name }, message: "Ebook publicado en el catálogo. La descarga privada se enviará después de confirmar el pago." }, { status: 201 });
  } catch (error) {
    if (variantId) await db.from("product_variants").update({ active: false }).eq("id", variantId);
    if (productId) await db.from("products").update({ active: false }).eq("id", productId);
    if (storagePath) await db.storage.from(BUCKET).remove([storagePath]);
    console.error("admin create ebook:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo crear el ebook." }, { status: 500 });
  }
}
