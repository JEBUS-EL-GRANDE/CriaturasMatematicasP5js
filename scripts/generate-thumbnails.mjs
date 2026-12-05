import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/thumbnails');
mkdirSync(outDir, { recursive: true });

function saveSvg(filename, body, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="${label}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="50%" r="72%">
      <stop offset="0%" stop-color="#141927" />
      <stop offset="100%" stop-color="#090b10" />
    </radialGradient>
  </defs>
  <rect width="640" height="360" fill="url(#bg)" />
  <g opacity="0.16" stroke="#64748b" stroke-width="0.6">
    <line x1="0" y1="180" x2="640" y2="180" />
    <line x1="320" y1="0" x2="320" y2="360" />
  </g>
  ${body}
</svg>\n`;
  writeFileSync(resolve(outDir, filename), svg, 'utf8');
}

// 1. Mariposa Polar Armónica
{
  const pts = [];
  const scale = 38;
  for (let i = 0; i <= 720; i++) {
    const t = (i / 720) * Math.PI * 4;
    const r =
      Math.exp(Math.cos(t)) -
      2 * Math.cos(4 * t) +
      Math.pow(Math.sin(t / 12), 5);
    const x = 320 + r * Math.sin(t) * scale;
    const y = 180 - r * Math.cos(t) * scale;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  saveSvg(
    'mariposa-polar.svg',
    `<defs>
      <linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#22d3ee" />
        <stop offset="50%" stop-color="#818cf8" />
        <stop offset="100%" stop-color="#f472b6" />
      </linearGradient>
    </defs>
    <polyline fill="none" stroke="url(#g1)" stroke-width="2.1" points="${pts.join(' ')}" />`,
    'Mariposa Polar Armónica',
  );
}

// 2. Cardioide Pez Koi
{
  const layers = [];
  for (let capa = 0; capa < 12; capa++) {
    const pts = [];
    const shift = capa * 0.18;
    const hue = 190 + capa * 14;
    for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.08) {
      const onda = Math.sin(a * 3 + shift) * 0.18;
      const cuerpo = (1 - Math.cos(a)) * (0.55 + 0.15 * Math.sin(a * 2));
      const x = 320 + Math.cos(a) * 104 * (0.9 + onda) - 26;
      const y = 180 + Math.sin(a) * 104 * cuerpo;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    layers.push(
      `<polygon fill="none" stroke="hsl(${hue}, 85%, 64%)" stroke-opacity="0.72" stroke-width="1.5" points="${pts.join(' ')}" />`,
    );
  }
  saveSvg('pez-koi.svg', layers.join('\n  '), 'Cardioide Pez Koi');
}

// 3. Curvas de Lissajous en Fase
{
  const paths = [];
  const colors = ['#38bdf8', '#818cf8', '#e879f9'];
  for (let c = 0; c < 3; c++) {
    const phase = 0.55 + c * 0.24;
    const pts = [];
    for (let i = 0; i <= 400; i++) {
      const t = (i / 400) * Math.PI * 2;
      const x = 320 + 215 * Math.sin(3 * t + phase);
      const y = 180 + 132 * Math.sin(4 * t);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    paths.push(
      `<polyline fill="none" stroke="${colors[c]}" stroke-opacity="0.82" stroke-width="2" points="${pts.join(' ')}" />`,
    );
  }
  saveSvg('lissajous.svg', paths.join('\n  '), 'Curvas de Lissajous en Fase');
}

// 4. Campo Vectorial sin(x)*cos(y)
{
  const lines = [];
  const step = 28;
  for (let x = step / 2; x < 640; x += step) {
    for (let y = step / 2; y < 360; y += step) {
      const nx = ((x / 640) * 2 - 1) * Math.PI * 1.5;
      const ny = ((y / 360) * 2 - 1) * Math.PI * 1.5;
      const val = Math.sin(nx) * Math.cos(ny);
      const ang = val * Math.PI;
      const len = step * 0.38;
      const dx = (Math.cos(ang) * len) / 2;
      const dy = (Math.sin(ang) * len) / 2;
      const hue = 175 + ((val + 1) / 2) * 120;
      lines.push(
        `<line x1="${(x - dx).toFixed(1)}" y1="${(y - dy).toFixed(1)}" x2="${(x + dx).toFixed(1)}" y2="${(y + dy).toFixed(1)}" stroke="hsl(${hue.toFixed(0)}, 82%, 65%)" stroke-width="2" stroke-linecap="round" />`,
      );
    }
  }
  saveSvg('campo-funciones.svg', lines.join('\n  '), 'Campo Vectorial sin(x) cos(y)');
}

// 5. Espiral de Phyllotaxis Áurea
{
  const dots = [];
  const golden = (137.507764 * Math.PI) / 180;
  for (let n = 0; n < 340; n++) {
    const a = n * golden;
    const r = 8.4 * Math.sqrt(n);
    const x = 320 + r * Math.cos(a);
    const y = 180 + r * Math.sin(a);
    const hue = (165 + (n / 340) * 155) % 360;
    const rad = 1.6 + (n / 340) * 2.8;
    dots.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="hsl(${hue.toFixed(0)}, 80%, 66%)" fill-opacity="0.9" />`,
    );
  }
  saveSvg('phyllotaxis.svg', dots.join('\n  '), 'Espiral de Phyllotaxis Áurea');
}

// 6. Rosa de Maurer Dinámica
{
  const maurerPts = [];
  const rosePts = [];
  const n = 6;
  const d = 71;
  const radius = 148;
  for (let i = 0; i <= 360; i++) {
    const k = ((i * d) * Math.PI) / 180;
    const r = radius * Math.sin(n * k);
    maurerPts.push(`${(320 + r * Math.cos(k)).toFixed(1)},${(180 + r * Math.sin(k)).toFixed(1)}`);

    const k2 = (i * Math.PI) / 180;
    const r2 = radius * Math.sin(n * k2);
    rosePts.push(`${(320 + r2 * Math.cos(k2)).toFixed(1)},${(180 + r2 * Math.sin(k2)).toFixed(1)}`);
  }
  saveSvg(
    'rosa-maurer.svg',
    `<polyline fill="none" stroke="#38bdf8" stroke-opacity="0.52" stroke-width="1" points="${maurerPts.join(' ')}" />
    <polyline fill="none" stroke="#f472b6" stroke-width="2.1" points="${rosePts.join(' ')}" />`,
    'Rosa de Maurer Dinámica',
  );
}

// 7. Placeholder general
saveSvg(
  'placeholder.svg',
  `<circle cx="320" cy="180" r="90" fill="none" stroke="#38bdf8" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="6 6" />
  <circle cx="320" cy="180" r="46" fill="none" stroke="#a855f7" stroke-opacity="0.7" stroke-width="2" />
  <text x="320" y="316" text-anchor="middle" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="14">Figura matemática</text>`,
  'Miniatura matemática predeterminada',
);

console.log('Miniaturas SVG generadas correctamente en public/thumbnails/');

