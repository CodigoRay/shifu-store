export type ProductContentInput = {
  slug: string;
  category?: string | null;
  imageUrl?: string | null;
  name?: string;
};

export type ProductContent = {
  tagline: string;
  description: string;
  highlights: string[];
  note: string;
};

const productImages: Record<string, string> = {
  "camiseta-dojo-oversize": "/images/camiseta-dojo-v3.webp",
  "camiseta-horizonte": "/images/camiseta-horizonte.webp",
  "gorra-shifu-club": "/images/gorra-shifu.webp",
  "hoodie-esencia": "/images/hoodie-esencia.webp",
};

const productContent: Record<string, ProductContent> = {
  "reconstruye-tu-mente": {
    tagline: "Una guía para volver a construirte desde adentro",
    description: "Un recorrido práctico para dejar de vivir desde tus heridas, recuperar dirección y trabajar en la persona que quieres llegar a ser. Combina reflexión, ejercicios y acciones para llevar las ideas a tu vida diaria.",
    highlights: ["Edición ampliada de 112 páginas en PDF", "Programa práctico de 30 días", "Cinco recursos complementarios", "Enfoque en identidad, mentalidad, disciplina y propósito", "Entrega digital por correo después de confirmar el pago"],
    note: "Producto digital. No se envía ningún artículo físico.",
  },
  "camiseta-dojo-oversize": {
    tagline: "Diseñada para llevar la identidad del dojo",
    description: "Una camiseta de estética urbana y silueta oversize, con un diseño sobrio y el emblema Shifu al centro. Una pieza versátil para representar a la comunidad dentro y fuera del stream.",
    highlights: ["Silueta oversize", "Emblema central Shifu", "Consulta las tallas y colores disponibles antes de añadirla al carrito"],
    note: "La imagen mostrada es una referencia visual provisional. El producto real puede presentar variaciones.",
  },
  "camiseta-horizonte": {
    tagline: "Minimalismo para todos los días",
    description: "Una camiseta de tono crema y estética limpia. Su diseño discreto permite combinarla fácilmente y mantiene el sello de Shifu Club en una prenda de uso diario.",
    highlights: ["Diseño minimalista en tono crema", "Emblema Shifu", "Consulta las tallas y colores disponibles antes de añadirla al carrito"],
    note: "La imagen mostrada es una referencia visual provisional. El producto real puede presentar variaciones.",
  },
  "gorra-shifu-club": {
    tagline: "El sello de la comunidad",
    description: "Una gorra de estilo clásico con el emblema Shifu como protagonista. Un accesorio sencillo para sumar identidad a cualquier combinación.",
    highlights: ["Diseño de estilo clásico", "Emblema Shifu al frente", "Consulta la variante y disponibilidad en el selector"],
    note: "La imagen mostrada es una referencia visual provisional. El producto real puede presentar variaciones.",
  },
  "hoodie-esencia": {
    tagline: "Comodidad con actitud",
    description: "Una sudadera con capucha de estética sobria, pensada para quienes quieren llevar la identidad Shifu Club en una prenda cómoda y fácil de combinar.",
    highlights: ["Diseño con capucha", "Estética sobria Shifu Club", "Consulta las tallas y colores disponibles antes de añadirla al carrito"],
    note: "La imagen mostrada es una referencia visual provisional. El producto real puede presentar variaciones.",
  },
};

export function getProductImage(product: ProductContentInput): string | null {
  // Prefer the maintained local reference for our first core SKUs so a stale
  // or broken Supabase image_url cannot leave the storefront card blank.
  const directMatch = productImages[product.slug];
  if (directMatch) return directMatch;
  if (product.imageUrl) return product.imageUrl;
  const category = (product.category ?? "").toUpperCase();
  if (category === "CAMISETAS") return "/images/camiseta-dojo-v3.webp";
  if (category === "GORRAS" || category === "ACCESORIOS") return "/images/gorra-shifu.webp";
  if (category === "HOODIES") return "/images/hoodie-esencia.webp";
  return null;
}

export function getProductContent(product: ProductContentInput): ProductContent {
  const known = productContent[product.slug];
  if (known) return known;
  const category = (product.category ?? "").toUpperCase();
  if (category === "EBOOKS") {
    return {
      tagline: "Aprende a tu ritmo, desde cualquier lugar",
      description: `${product.name ?? "Este ebook"} es una guía digital de Shifu Store. Revisa su descripción y el contenido disponible antes de comprar.`,
      highlights: ["Formato digital PDF", "Entrega por correo una vez confirmado el pago", "Acceso desde tus dispositivos compatibles con PDF"],
      note: "Producto digital. No se envía ningún artículo físico.",
    };
  }
  return {
    tagline: "Una pieza de la colección Shifu Club",
    description: `${product.name ?? "Este producto"} forma parte de la colección Shifu Club. Consulta las opciones de talla, color y disponibilidad antes de completar tu compra.`,
    highlights: ["Diseño de la colección Shifu Club", "Variantes y existencias sujetas al inventario publicado", "Envío calculado durante el checkout"],
    note: "Comprueba las características y la variante elegida antes de confirmar el pedido.",
  };
}
