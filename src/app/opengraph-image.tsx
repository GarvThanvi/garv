import { ImageResponse } from "next/og";

export const alt = "Garv Thanvi, software developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The same dot field as the site, caught as the light reaches the right-hand side.
const dots = Array.from({ length: 24 * 12 }, (_, i) => {
  const left = 25 + (i % 24) * 50;
  const top = 40 + Math.floor(i / 24) * 50;
  const off = (left - 900 - Math.sin(top * 0.008) * 70) / 150;
  return { left, top, opacity: 0.1 + 0.5 * Math.exp(-off * off) };
});

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 130px", background: "#09090a", color: "#f2f1ec" }}>
        {dots.map(({ left, top, opacity }) => (
          <div key={`${left}-${top}`} style={{ position: "absolute", left, top, width: 3, height: 3, background: "#f2f1ec", opacity }} />
        ))}
        <div style={{ fontSize: 56, letterSpacing: -2 }}>Garv Thanvi</div>
        <div style={{ fontSize: 28, color: "#98989e", marginTop: 14 }}>Software Developer</div>
      </div>
    ),
    size,
  );
}
