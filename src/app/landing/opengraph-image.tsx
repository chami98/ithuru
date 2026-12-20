import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const alt = "Ithuru: all your money, one clear total.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 90,
          background: BRAND.night,
          color: "#f2efe8",
        }}
      >
        <div style={{ fontSize: 44, color: BRAND.mint }}>Ithuru</div>
        <div style={{ fontSize: 82, marginTop: 24, maxWidth: 900, lineHeight: 1.1 }}>All your money, one clear total.</div>
        <div style={{ fontSize: 32, marginTop: 32, color: "#b9c0cc" }}>Cash, bank and savings, added up.</div>
      </div>
    ),
    size,
  );
}
