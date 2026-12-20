import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { LOGO_BOX, MARK_PATH, WORD_PATH } from "@/lib/logo";

export const alt = "Ithuru: all your money, one clear total.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LOGO = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_BOX.join(" ")}" fill="${BRAND.mint}"><path d="${MARK_PATH + WORD_PATH}"/></svg>`,
).toString("base64")}`;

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
        <img alt="" src={LOGO} width={Math.round((LOGO_BOX[2] / LOGO_BOX[3]) * 72)} height={72} />
        <div style={{ fontSize: 82, marginTop: 24, maxWidth: 900, lineHeight: 1.1 }}>All your money, one clear total.</div>
        <div style={{ fontSize: 32, marginTop: 32, color: "#b9c0cc" }}>Cash, bank and savings, added up.</div>
      </div>
    ),
    size,
  );
}
