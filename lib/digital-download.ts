import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  const value = process.env.DIGITAL_DOWNLOAD_SECRET || process.env.SUPABASE_SECRET_KEY;
  if (!value) throw new Error("Falta configurar la clave de firma de descargas.");
  return value;
}

export function createDigitalDownloadSignature(orderId: string, productId: string, expires: number): string {
  return createHmac("sha256", secret()).update(orderId + ":" + productId + ":" + expires).digest("hex");
}

export function verifyDigitalDownloadSignature(orderId: string, productId: string, expires: number, signature: string): boolean {
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(expires) || expires <= now || expires > now + 31 * 24 * 60 * 60) return false;
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = Buffer.from(createDigitalDownloadSignature(orderId, productId, expires), "hex");
  const received = Buffer.from(signature, "hex");
  return expected.length === received.length && timingSafeEqual(expected, received);
}
