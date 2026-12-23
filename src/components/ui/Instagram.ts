import { createLucideIcon } from "lucide-react";

// O contorno da câmera é próprio da marca. A preferência da loja vale para o botão.
// A margem de uma unidade mantém o traço dentro do SVG, inclusive nos tamanhos pequenos.
export const Instagram = createLucideIcon("Instagram", [
  [
    "path",
    {
      key: "moldura",
      strokeWidth: "2",
      d: "M12 2c-2.97 0-3.35.01-4.52.07C4.02 2.23 2.23 4.02 2.07 7.48 2.01 8.65 2 9.03 2 12s.01 3.35.07 4.52c.16 3.46 1.95 5.25 5.41 5.41C8.65 21.99 9.03 22 12 22s3.35-.01 4.52-.07c3.46-.16 5.25-1.95 5.41-5.41.06-1.17.07-1.55.07-4.52s-.01-3.35-.07-4.52c-.16-3.46-1.95-5.25-5.41-5.41C15.35 2.01 14.97 2 12 2Z",
    },
  ],
  ["circle", { key: "lente", cx: "12", cy: "12", r: "4.65", strokeWidth: "2" }],
  [
    "circle",
    { key: "flash", cx: "17.87", cy: "6.13", r: "1.32", fill: "currentColor", stroke: "none" },
  ],
]);
