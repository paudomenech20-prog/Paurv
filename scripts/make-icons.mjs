// Genera les icones PNG de PAURV a partir d'un SVG (fons opac, apte per a iOS).
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const arc = (cx, cy, r, startDeg, endDeg) => {
  const rad = (d) => ((d - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
};

// scale: proporció del contingut (1 = normal, 0.78 = zona segura "maskable")
const svg = (scale = 1, transparent = false) => {
  const s = 512;
  const c = s / 2;
  const r = 150 * scale;
  const w = 46 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF8EC"/>
      <stop offset="1" stop-color="#F6E9DA"/>
    </linearGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#E7A9B3"/>
      <stop offset="0.5" stop-color="#C3ACE0"/>
      <stop offset="1" stop-color="#93B98C"/>
    </linearGradient>
  </defs>
  ${transparent ? '' : `<rect width="${s}" height="${s}" fill="url(#bg)"/>`}
  <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#EADFD2" stroke-width="${w}"/>
  <path d="${arc(c, c, r, 0, 285)}" fill="none" stroke="url(#ring)" stroke-width="${w}" stroke-linecap="round"/>
  <text x="${c}" y="${c + 62 * scale}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="800" font-size="${178 * scale}" fill="#2E2833">P</text>
  <circle cx="${c + r * Math.cos(((285 - 90) * Math.PI) / 180)}" cy="${c + r * Math.sin(((285 - 90) * Math.PI) / 180)}" r="${10 * scale}" fill="#FFF8EC"/>
</svg>`;
};

const out = async (name, size, scale = 1) => {
  await sharp(Buffer.from(svg(scale))).resize(size, size).png().toFile(`public/${name}`);
  console.log('✓', name);
};

writeFileSync('public/favicon.svg', svg(1));
await out('pwa-192x192.png', 192);
await out('pwa-512x512.png', 512);
await out('maskable-512x512.png', 512, 0.74);
await out('apple-touch-icon.png', 180);
await out('favicon-32.png', 32);
