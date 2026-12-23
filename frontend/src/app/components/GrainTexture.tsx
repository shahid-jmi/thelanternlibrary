/**
 * The paper the site is printed on: two warm layers of SVG noise behind the
 * content (never over it, so photos and text stay crisp, and the cream cards
 * read as separate sheets laid on the paper).
 *
 * - Mottling: large, soft, uneven tone, like handmade or old paper. A big
 *   tile (600px) so the repeat isn't noticeable.
 * - Fibres: a fine warm grain (brown, not grey) for the tooth of the sheet.
 *
 * Each baseFrequency × tile size is a whole number (0.01 × 600, 0.675 × 240),
 * which stitchTiles needs to make the tiles meet without visible seams; the
 * filter region is pinned to the tile (x/y 0, 100%), since the default region
 * is 10% larger on every side and would stitch at the wrong edges.
 *
 * Colour and alpha come from the filters' colour matrix (warm brown, alpha
 * from the noise), so the layers tint rather than grey the paper. Blend mode
 * and strength per theme live in styles/index.css (.paper-texture).
 */
const MOTTLE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600'><filter id='m' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.01' numOctaves='4' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42  0 0 0 0 0.28  0 0 0 0 0.12  0.8 0 0 0 -0.3'/></filter><rect width='600' height='600' filter='url(#m)'/></svg>`;

const FIBRE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.675' numOctaves='3' seed='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 0 0.08  1.3 0 0 0 -0.5'/></filter><rect width='240' height='240' filter='url(#f)'/></svg>`;

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

export default function GrainTexture() {
  return (
    <div
      aria-hidden="true"
      className="paper-texture pointer-events-none fixed inset-0 z-[1]"
      style={{
        backgroundImage: `${svgUrl(FIBRE_SVG)}, ${svgUrl(MOTTLE_SVG)}`,
        backgroundSize: '240px 240px, 600px 600px',
      }}
    />
  );
}
