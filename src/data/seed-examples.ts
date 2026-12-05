import type { Category, Figure } from '../types/gallery';

export const INITIAL_CATEGORIES: Array<Omit<Category, 'createdAt' | 'updatedAt'>> = [
  {
    id: 'animales-matematicos',
    name: 'Animales matemáticos',
    slug: 'animales-matematicos',
    order: 1,
    published: true,
  },
  {
    id: 'funciones',
    name: 'Funciones',
    slug: 'funciones',
    order: 2,
    published: true,
  },
  {
    id: 'figuras-abstractas',
    name: 'Figuras abstractas',
    slug: 'figuras-abstractas',
    order: 3,
    published: true,
  },
];

export const INITIAL_FIGURES: Array<Omit<Figure, 'createdAt' | 'updatedAt'>> = [
  {
    id: 'mariposa-polar-armonica',
    name: 'Mariposa Polar Armónica',
    categoryId: 'animales-matematicos',
    description:
      'Curva polar r(θ) = exp(cos θ) - 2 cos(4θ) + sin^5(θ/12) con modulación cromática temporal.',
    thumbnailUrl: 'thumbnails/mariposa-polar.svg',
    status: 'published',
    code: `// Mariposa Polar Armónica
let fase = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
  strokeWeight(1.8);
}

function draw() {
  background(228, 35, 8, 18);
  translate(width / 2, height / 2);

  const escala = min(width, height) * 0.11;
  const pasos = 720;

  noFill();
  beginShape();
  for (let i = 0; i <= pasos; i++) {
    const t = map(i, 0, pasos, 0, TWO_PI * 2);
    const r =
      exp(cos(t)) -
      2 * cos(4 * t + sin(fase) * 0.35) +
      pow(sin(t / 12), 5);
    const x = r * sin(t) * escala;
    const y = -r * cos(t) * escala;

    const tono = (map(i, 0, pasos, 175, 320) + fase * 25) % 360;
    stroke(tono, 82, 96, 85);
    vertex(x, y);
  }
  endShape();

  fase += 0.02;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}`,
  },
  {
    id: 'cardioide-pez-koi',
    name: 'Cardioide Pez Koi',
    categoryId: 'animales-matematicos',
    description:
      'Silueta paramétrica formada por una envolvente cardioide y ondas sinusoidales en fase.',
    thumbnailUrl: 'thumbnails/pez-koi.svg',
    status: 'published',
    code: `// Silueta Paramétrica Pez Koi
let tAnim = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
}

function draw() {
  background(220, 42, 7);
  translate(width / 2, height / 2);

  const radio = min(width, height) * 0.28;
  noFill();

  for (let capa = 0; capa < 14; capa++) {
    const desplazamiento = capa * 0.18;
    stroke(map(capa, 0, 13, 185, 28), 85, 95, 70);
    strokeWeight(1.5);

    beginShape();
    for (let a = 0; a <= TWO_PI + 0.05; a += 0.05) {
      const onda = sin(a * 3 - tAnim + desplazamiento) * 0.18;
      const cuerpo = (1 - cos(a)) * (0.55 + 0.15 * sin(a * 2 + tAnim));
      const x = cos(a) * radio * (0.9 + onda) - radio * 0.25;
      const y = sin(a) * radio * cuerpo;
      vertex(x, y);
    }
    endShape(CLOSE);
  }

  tAnim += 0.035;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}`,
  },
  {
    id: 'interferencia-lissajous',
    name: 'Curvas de Lissajous en Fase',
    categoryId: 'funciones',
    description:
      'Sistema paramétrico x = A·sin(3t + δ), y = B·sin(4t) con deriva continua de fase.',
    thumbnailUrl: 'thumbnails/lissajous.svg',
    status: 'published',
    code: `// Curvas de Lissajous: x = sin(3t + δ), y = sin(4t)
let delta = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
}

function draw() {
  background(230, 30, 7, 22);
  translate(width / 2, height / 2);

  const ampX = width * 0.36;
  const ampY = height * 0.36;
  const muestras = 600;

  noFill();
  for (let capa = 0; capa < 3; capa++) {
    const fase = delta + capa * 0.22;
    stroke(188 + capa * 38, 82, 95, 78);
    strokeWeight(1.8);

    beginShape();
    for (let i = 0; i <= muestras; i++) {
      const t = map(i, 0, muestras, 0, TWO_PI);
      const x = ampX * sin(3 * t + fase);
      const y = ampY * sin(4 * t);
      vertex(x, y);
    }
    endShape();
  }

  delta += 0.018;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}`,
  },
  {
    id: 'campo-seno-coseno',
    name: 'Campo Vectorial sin(x)·cos(y)',
    categoryId: 'funciones',
    description:
      'Visualización de la función f(x, y) = sin(kx)·cos(ky) mediante vectores rotatorios modulados.',
    thumbnailUrl: 'thumbnails/campo-funciones.svg',
    status: 'published',
    code: `// Campo Vectorial Trigonométrico f(x, y) = sin(x) * cos(y)
let tiempo = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
}

function draw() {
  background(225, 36, 8);
  const paso = max(24, floor(min(width, height) / 18));

  for (let x = paso / 2; x < width; x += paso) {
    for (let y = paso / 2; y < height; y += paso) {
      const nx = map(x, 0, width, -PI * 1.5, PI * 1.5);
      const ny = map(y, 0, height, -PI * 1.5, PI * 1.5);

      const valor = sin(nx + tiempo) * cos(ny - tiempo * 0.7);
      const angulo = valor * PI;
      const longitud = paso * 0.42;

      const tono = map(valor, -1, 1, 170, 295);
      stroke(tono, 80, 96, 90);
      strokeWeight(2);

      const dx = cos(angulo) * longitud;
      const dy = sin(angulo) * longitud;
      line(x - dx * 0.5, y - dy * 0.5, x + dx * 0.5, y + dy * 0.5);
    }
  }

  tiempo += 0.025;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}`,
  },
  {
    id: 'phyllotaxis-aurea',
    name: 'Espiral de Phyllotaxis Áurea',
    categoryId: 'figuras-abstractas',
    description:
      'Modelo de Vogel basado en el ángulo áureo (~137.508°) con radio proporcional a √n.',
    thumbnailUrl: 'thumbnails/phyllotaxis.svg',
    status: 'published',
    code: `// Espiral de Phyllotaxis (Ángulo Áureo = 137.50776°)
let rotacion = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
  noStroke();
}

function draw() {
  background(232, 34, 7);
  translate(width / 2, height / 2);

  const total = 420;
  const anguloAureo = radians(137.507764);
  const escala = min(width, height) * 0.021;

  for (let n = 0; n < total; n++) {
    const a = n * anguloAureo + rotacion;
    const r = escala * sqrt(n);
    const x = r * cos(a);
    const y = r * sin(a);

    const tono = (map(n, 0, total, 165, 320) + rotacion * 40) % 360;
    const radioPunto = map(n, 0, total, 3.2, 8.5);
    fill(tono, 78, 98, 88);
    circle(x, y, radioPunto);
  }

  rotacion += 0.008;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}`,
  },
  {
    id: 'rosa-de-maurer',
    name: 'Rosa de Maurer Dinámica',
    categoryId: 'figuras-abstractas',
    description:
      'Poligonal sobre la rosa polar r = sin(nθ) evaluada en incrementos angulares d·k.',
    thumbnailUrl: 'thumbnails/rosa-maurer.svg',
    status: 'published',
    code: `// Rosa de Maurer: θ = k * d°, r = sin(n * θ)
let pasoD = 71;

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
}

function draw() {
  background(228, 35, 7);
  translate(width / 2, height / 2);

  const n = 6;
  const radio = min(width, height) * 0.4;
  const d = pasoD + sin(frameCount * 0.01) * 18;

  noFill();
  stroke(195, 75, 96, 55);
  strokeWeight(1);

  beginShape();
  for (let i = 0; i <= 360; i++) {
    const k = radians(i * d);
    const r = radio * sin(n * k);
    vertex(r * cos(k), r * sin(k));
  }
  endShape();

  stroke(325, 82, 98, 90);
  strokeWeight(2.2);
  beginShape();
  for (let i = 0; i <= 360; i++) {
    const k = radians(i);
    const r = radio * sin(n * k);
    vertex(r * cos(k), r * sin(k));
  }
  endShape();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}`,
  },
];

