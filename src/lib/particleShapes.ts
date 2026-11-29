// Procedural 3D point-cloud generators for Meridian 404.
// Produces 3 distinct architectural & shortwave sculptures with edge-weighted
// concentration and zero external image dependencies.

function boxPoints(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  out: number[],
  samples: number,
  edgeBias = 0.75
) {
  for (let i = 0; i < samples; i++) {
    const face = Math.floor(Math.random() * 6);
    let u = Math.random() * 2 - 1;
    let v = Math.random() * 2 - 1;
    if (Math.random() < edgeBias) {
      if (Math.random() < 0.5) u = Math.sign(u || 1) * (0.86 + Math.random() * 0.14);
      else v = Math.sign(v || 1) * (0.86 + Math.random() * 0.14);
    }
    let x = 0;
    let y = 0;
    let z = 0;
    const hw = w * 0.5;
    const hh = h * 0.5;
    const hd = d * 0.5;

    if (face === 0) {
      x = hw;
      y = u * hh;
      z = v * hd;
    } else if (face === 1) {
      x = -hw;
      y = u * hh;
      z = v * hd;
    } else if (face === 2) {
      x = u * hw;
      y = hh;
      z = v * hd;
    } else if (face === 3) {
      x = u * hw;
      y = -hh;
      z = v * hd;
    } else if (face === 4) {
      x = u * hw;
      y = v * hh;
      z = hd;
    } else {
      x = u * hw;
      y = v * hh;
      z = -hd;
    }
    out.push(cx + x, cy + y, cz + z);
  }
}

function ringPoints(
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  thickness: number,
  tiltX: number,
  out: number[],
  samples: number
) {
  const cosT = Math.cos(tiltX);
  const sinT = Math.sin(tiltX);
  for (let i = 0; i < samples; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = radius + (Math.random() - 0.5) * thickness;
    const lx = Math.cos(a) * r;
    const ly = (Math.random() - 0.5) * thickness;
    const lz = Math.sin(a) * r;

    const ry = ly * cosT - lz * sinT;
    const rz = ly * sinT + lz * cosT;
    out.push(cx + lx, cy + ry, cz + rz);
  }
}

/**
 * Shape 1: Modernist Sub-Atlantic Relay Pavilion + Broadcast Mast
 * Thin overhanging roof slab, 2x4 slim columns, two-step plinth, and rooftop antenna array.
 */
export function buildPavilionPositions(count: number): Float32Array {
  const raw: number[] = [];

  // Overhanging roof slab (40% of points on dramatic horizontal edges)
  boxPoints(0, 1.85, 0, 11.4, 0.36, 6.4, raw, Math.floor(count * 0.28), 0.84);
  // Roof fascia trim line
  boxPoints(0, 1.62, 0, 10.6, 0.14, 5.8, raw, Math.floor(count * 0.08), 0.9);

  // Two-step architectural plinth
  boxPoints(0, -1.9, 0, 10.8, 0.34, 6.2, raw, Math.floor(count * 0.14), 0.8);
  boxPoints(0, -2.28, 0, 12.2, 0.36, 7.2, raw, Math.floor(count * 0.14), 0.8);

  // 2 x 4 slim square columns
  const colXs = [-4.2, -1.4, 1.4, 4.2];
  const colZs = [-2.0, 2.0];
  const perCol = Math.floor((count * 0.22) / 8);
  for (const x of colXs) {
    for (const z of colZs) {
      boxPoints(x, -0.06, z, 0.34, 3.45, 0.34, raw, perCol, 0.85);
    }
  }

  // Interior glass / transmitter core
  boxPoints(-0.6, -0.25, 0, 3.6, 2.9, 2.2, raw, Math.floor(count * 0.06), 0.92);

  // Rooftop shortwave beacon mast & parabolic wave rings
  boxPoints(2.8, 3.15, 0, 0.18, 2.4, 0.18, raw, Math.floor(count * 0.03), 0.7);
  ringPoints(2.8, 3.9, 0, 1.15, 0.16, 0.45, raw, Math.floor(count * 0.03));
  ringPoints(2.8, 3.9, 0, 0.6, 0.12, 0.45, raw, Math.floor(count * 0.02));

  const arr = new Float32Array(count * 3);
  const avail = Math.floor(raw.length / 3);
  for (let i = 0; i < count; i++) {
    const src = (i % avail) * 3;
    // Slight 3/4 architectural perspective tilt
    const px = raw[src];
    const py = raw[src + 1];
    const pz = raw[src + 2];
    const tilt = 0.22;
    const cosY = Math.cos(tilt);
    const sinY = Math.sin(tilt);
    const rx = px * cosY - pz * sinY;
    const rz = px * sinY + pz * cosY;

    arr[i * 3] = rx;
    arr[i * 3 + 1] = py * 0.95 + rz * 0.14;
    arr[i * 3 + 2] = rz * 0.88;
  }

  // Shuffle Shape 1 points (Fisher-Yates) so morph bursts organically across space
  for (let n = count - 1; n > 0; n--) {
    const j = Math.floor(Math.random() * n);
    const n3 = n * 3;
    const j3 = j * 3;
    const tx = arr[n3];
    const ty = arr[n3 + 1];
    const tz = arr[n3 + 2];
    arr[n3] = arr[j3];
    arr[n3 + 1] = arr[j3 + 1];
    arr[n3 + 2] = arr[j3 + 2];
    arr[j3] = tx;
    arr[j3 + 1] = ty;
    arr[j3 + 2] = tz;
  }

  return arr;
}

/**
 * Shape 2: Ribbed Geodesic Dome with Open Oculus Ring
 * 20 curved ribs spanning between a round oculus ring and a heavy base ring.
 */
export function buildDomePositions(count: number): Float32Array {
  const arr = new Float32Array(count * 3);
  const numRibs = 20;
  const radius = 5.4;
  const oculusR = 1.25;

  for (let i = 0; i < count; i++) {
    const pick = Math.random();
    let x = 0;
    let y = 0;
    let z = 0;

    if (pick < 0.62) {
      // 20 curved architectural ribs
      const ribIdx = i % numRibs;
      const baseAngle = (ribIdx / numRibs) * Math.PI * 2;
      const t = Math.random(); // 0 = base, 1 = oculus
      const phi = t * (Math.PI * 0.43); // stop cleanly at oculus ring
      const r = Math.cos(phi) * radius;
      const h = Math.sin(phi) * 4.4 - 1.65;
      const ribThickness = (Math.random() - 0.5) * 0.055;
      const radialThick = (Math.random() - 0.5) * 0.22;
      const angle = baseAngle + ribThickness;

      x = Math.cos(angle) * (r + radialThick);
      y = h;
      z = Math.sin(angle) * (r + radialThick);
    } else if (pick < 0.77) {
      // Top oculus ring
      const a = Math.random() * Math.PI * 2;
      const r = oculusR + (Math.random() - 0.5) * 0.34;
      x = Math.cos(a) * r;
      y = 2.68 + (Math.random() - 0.5) * 0.22;
      z = Math.sin(a) * r;
    } else if (pick < 0.92) {
      // Heavy circular base ring
      const a = Math.random() * Math.PI * 2;
      const r = radius + (Math.random() - 0.5) * 0.46;
      x = Math.cos(a) * r;
      y = -1.68 + (Math.random() - 0.5) * 0.28;
      z = Math.sin(a) * r;
    } else {
      // Mid-latitude tension rings
      const tier = i % 2 === 0 ? 0.32 : 0.66;
      const phi = tier * (Math.PI * 0.43);
      const r = Math.cos(phi) * radius + (Math.random() - 0.5) * 0.14;
      const a = Math.random() * Math.PI * 2;
      x = Math.cos(a) * r;
      y = Math.sin(phi) * 4.4 - 1.65 + (Math.random() - 0.5) * 0.1;
      z = Math.sin(a) * r;
    }

    // Slight forward tilt so oculus ring is visible
    const tilt = 0.26;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    arr[i * 3] = x;
    arr[i * 3 + 1] = y * cosT - z * sinT;
    arr[i * 3 + 2] = y * sinT + z * cosT;
  }

  return arr;
}

/**
 * Shape 3: Upright Fluted Ionic Relay Column
 * Square plinth, two-torus base, 20-flute shaft, necking, and twin spiral Ionic volutes.
 */
export function buildColumnPositions(count: number): Float32Array {
  const arr = new Float32Array(count * 3);
  const flutes = 20;

  for (let i = 0; i < count; i++) {
    const pick = Math.random();
    let x = 0;
    let y = 0;
    let z = 0;

    if (pick < 0.56) {
      // Fluted shaft with subtle entasis taper
      const t = Math.random(); // 0 bottom to 1 top
      y = -3.3 + t * 6.4;
      const baseRadius = 1.18 - t * 0.2;
      const angle = Math.random() * Math.PI * 2;
      const fluteIndent = Math.abs(Math.cos(angle * flutes * 0.5)) * 0.08;
      const r = baseRadius - fluteIndent + (Math.random() - 0.5) * 0.05;
      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
    } else if (pick < 0.72) {
      // Twin spiral Ionic volutes at capital
      const side = i % 2 === 0 ? -1 : 1;
      const theta = Math.random() * Math.PI * 4.2;
      const spiralR = 0.12 + (1 - theta / (Math.PI * 4.4)) * 0.68;
      x = side * (1.28 + Math.cos(theta) * spiralR);
      y = 3.55 + Math.sin(theta) * spiralR;
      z = (Math.random() - 0.5) * 1.35;
    } else if (pick < 0.82) {
      // Capital abacus & egg-and-dart collar
      const isAbacus = Math.random() > 0.45;
      if (isAbacus) {
        x = (Math.random() - 0.5) * 3.5;
        y = 4.25 + (Math.random() - 0.5) * 0.36;
        z = (Math.random() - 0.5) * 2.2;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = 1.08 + Math.sin(a * 12) * 0.06;
        x = Math.cos(a) * r;
        y = 3.25 + (Math.random() - 0.5) * 0.35;
        z = Math.sin(a) * r;
      }
    } else {
      // Two-torus base + square plinth
      const isPlinth = Math.random() > 0.52;
      if (isPlinth) {
        const edge = Math.random() > 0.3;
        let u = Math.random() * 2 - 1;
        let v = Math.random() * 2 - 1;
        if (edge) {
          if (Math.random() > 0.5) u = Math.sign(u || 1) * (0.88 + Math.random() * 0.12);
          else v = Math.sign(v || 1) * (0.88 + Math.random() * 0.12);
        }
        x = u * 1.85;
        y = -4.25 + (Math.random() - 0.5) * 0.55;
        z = v * 1.85;
      } else {
        const upperTorus = Math.random() > 0.5;
        const torusR = upperTorus ? 1.38 : 1.56;
        const torusY = upperTorus ? -3.45 : -3.82;
        const a = Math.random() * Math.PI * 2;
        const tube = Math.random() * Math.PI * 2;
        const rr = torusR + Math.cos(tube) * 0.18;
        x = Math.cos(a) * rr;
        y = torusY + Math.sin(tube) * 0.16;
        z = Math.sin(a) * rr;
      }
    }

    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }

  return arr;
}
