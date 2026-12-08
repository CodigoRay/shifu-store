import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { verifyDigitalDownloadSignature } from "@/lib/digital-download";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Falta configurar Supabase en el servidor.");
  return createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const orderId = params.get("orderId") || "";
    const productId = params.get("productId") || "";
    const expires = Number(params.get("expires"));
    const signature = params.get("signature") || "";

    if (!UUID_RE.test(orderId) || !UUID_RE.test(productId) ||
      !verifyDigitalDownloadSignature(orderId, productId, expires, signature)) {
      return NextResponse.json({ error: "El enlace de descarga no es válido o ha caducado." }, { status: 403 });
    }

    const db = adminDb();
    const { data: order, error: orderError } = await db.from("orders")
      .select("id,payment_status").eq("id", orderId).maybeSingle();
    if (orderError || !order || order.payment_status !== "completed") {
      return NextResponse.json({ error: "El pedido no tiene un pago confirmado." }, { status: 403 });
    }

    const { data: item, error: itemError } = await db.from("order_items")
      .select("product_id").eq("order_id", orderId).eq("product_id", productId).maybeSingle();
    if (itemError || !item) {
      return NextResponse.json({ error: "Este ebook no forma parte del pedido." }, { status: 404 });
    }

    const { data: product, error: productError } = await db.from("products")
      .select("name,category,digital_file_path").eq("id", productId).maybeSingle();
    if (productError || !product || (product.category || "").toUpperCase() !== "EBOOKS" || !product.digital_file_path) {
      return NextResponse.json({ error: "El archivo digital todavía no está disponible. Contacta con soporte." }, { status: 404 });
    }

    const { data: signed, error: signedError } = await db.storage.from("digital-products")
      .createSignedUrl(product.digital_file_path, 300, { download: true });
    if (signedError || !signed?.signedUrl) {
      console.error("No se pudo firmar la descarga del ebook:", signedError?.message);
      return NextResponse.json({ error: "No se pudo preparar la descarga. Inténtalo nuevamente." }, { status: 503 });
    }

    return NextResponse.redirect(signed.signedUrl, { status: 303, headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("digital-download:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "No se pudo completar la descarga digital." }, { status: 500 });
  }
}
