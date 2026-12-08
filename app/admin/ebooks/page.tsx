"use client";

import { useEffect, useState, type FormEvent } from "react";

export default function AdminEbooksPage() {
  const [name, setName] = useState("Reconstruye tu mente — Ebook Premium");
  const [priceUsd, setPriceUsd] = useState("25");
  const [compareAtPriceUsd, setCompareAtPriceUsd] = useState("135");
  const [pdf, setPdf] = useState<File | null>(null);
  const [checking, setChecking] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/inventory", { cache: "no-store" }).then((response) => {
      if (!active) return;
      setLoggedIn(response.ok);
      if (response.status === 401) setError("Inicia sesión primero desde el panel administrativo.");
      if (!response.ok && response.status !== 401) setError("No se pudo verificar el panel. Revisa la conexión y las migraciones.");
    }).catch(() => {
      if (active) setError("No fue posible conectar con el panel administrativo.");
    }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pdf) {
      setError("Selecciona el archivo PDF del ebook.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("name", name);
      form.append("priceUsd", priceUsd);
      form.append("compareAtPriceUsd", compareAtPriceUsd);
      form.append("pdf", pdf);
      const response = await fetch("/api/admin/ebooks", { method: "POST", body: form });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) setLoggedIn(false);
      if (!response.ok) throw new Error(result.error || "No se pudo publicar el ebook.");
      setNotice(result.message || "Ebook publicado correctamente.");
      setPdf(null);
      const input = document.getElementById("ebook-pdf") as HTMLInputElement | null;
      if (input) input.value = "";
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo publicar el ebook.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f3ef] px-4 py-8 text-[#171717] md:px-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-[0.3em] text-[#7555b5]">SHIFU CLUB · PRODUCTOS DIGITALES</p>
            <h1 className="mt-2 text-3xl font-black">Publicar un ebook</h1>
            <p className="mt-2 text-sm text-black/55">Sube el PDF, define su precio y publícalo en la colección EBOOKS.</p>
          </div>
          <nav className="flex gap-2">
            <a href="/admin" className="border border-black/15 px-3 py-2 text-[10px] font-bold">PEDIDOS</a>
            <a href="/admin/inventario" className="border border-black/15 px-3 py-2 text-[10px] font-bold">INVENTARIO</a>
          </nav>
        </header>

        <section className="border border-black/10 bg-[#fffefa] p-6 md:p-8">
          <div className="mb-6 border-b border-black/10 pb-5">
            <span className="inline-block bg-[#d8c4ff] px-3 py-1 text-[9px] font-black tracking-widest">PRIMER EBOOK</span>
            <h2 className="mt-4 text-2xl font-black">Reconstruye tu mente</h2>
            <p className="mt-2 text-sm leading-6 text-black/55">La oferta de lanzamiento se muestra como precio especial frente al valor regular. El archivo solo se publicará cuando se guarde correctamente.</p>
            <p className="mt-3 text-lg font-black">$25 USD <span className="ml-2 text-sm font-medium text-black/40 line-through">$135 USD</span></p>
          </div>

          {checking ? <p className="text-sm text-black/55">Comprobando sesión administrativa…</p> : !loggedIn ? (
            <div className="rounded border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {error || "Necesitas iniciar sesión en el panel."}
              <a href="/admin" className="ml-2 font-bold underline underline-offset-4">Ir al administrador</a>
            </div>
          ) : (
            <form onSubmit={publish} className="space-y-5">
              <label className="block text-xs font-bold">Nombre del producto
                <input required minLength={4} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full border border-black/15 bg-white px-4 py-3 text-sm font-normal" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold">Precio especial (USD)
                  <input required type="number" min="0.01" max="10000" step="0.01" value={priceUsd} onChange={(event) => setPriceUsd(event.target.value)} className="mt-2 w-full border border-black/15 bg-white px-4 py-3 text-sm font-normal" />
                </label>
                <label className="block text-xs font-bold">Precio regular (USD)
                  <input required type="number" min="0.01" max="10000" step="0.01" value={compareAtPriceUsd} onChange={(event) => setCompareAtPriceUsd(event.target.value)} className="mt-2 w-full border border-black/15 bg-white px-4 py-3 text-sm font-normal" />
                </label>
              </div>
              <label className="block text-xs font-bold">Archivo PDF del ebook
                <input id="ebook-pdf" required type="file" accept="application/pdf,.pdf" onChange={(event) => setPdf(event.target.files?.[0] ?? null)} className="mt-2 block w-full border border-black/15 bg-white px-4 py-3 text-xs font-normal file:mr-3 file:border-0 file:bg-[#d8c4ff] file:px-3 file:py-2 file:text-[10px] file:font-bold" />
                <span className="mt-1 block text-[10px] font-normal text-black/45">PDF máximo 4 MB. Se guarda en almacenamiento privado, no en una URL pública.</span>
              </label>
              {error && <p role="alert" className="border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</p>}
              {notice && <p role="status" className="border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p>}
              <button type="submit" disabled={busy || !loggedIn} className="w-full bg-[#171717] px-6 py-4 text-[10px] font-bold tracking-[0.2em] text-white transition hover:bg-[#7555b5] disabled:opacity-50">
                {busy ? "SUBIENDO Y PUBLICANDO…" : "PUBLICAR EBOOK EN SHIFU STORE"}
              </button>
            </form>
          )}
          <p className="mt-6 text-[10px] leading-5 text-black/45">Los pagos de productos físicos en Colombia siguen pendientes de integrar Wompi; PayPal puede usarse para el pedido digital según disponibilidad de la cuenta del comprador.</p>
        </section>
      </div>
    </main>
  );
}
