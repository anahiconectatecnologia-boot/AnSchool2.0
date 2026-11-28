'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Box, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { Visual3DConfig } from '@/types/anschool';
import MathText from '@/components/MathText';
import { clamp, formatNumber } from '@/lib/textUtils';

interface Palette {
  accent: THREE.Color;
  accent2: THREE.Color;
  danger: THREE.Color;
  ink: THREE.Color;
  line: THREE.Color;
  muted: THREE.Color;
  warn: THREE.Color;
}

interface OrbitState {
  theta: number;
  phi: number;
  radius: number;
  target: THREE.Vector3;
  minRadius: number;
  maxRadius: number;
}

interface Engine {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  content: THREE.Group;
  orbit: OrbitState;
  home: { theta: number; phi: number; radius: number; target: THREE.Vector3 };
  pulses: THREE.Object3D[];
  sceneKey: string;
}

function cssColor(name: string, fallback: string): THREE.Color {
  try {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return new THREE.Color(value || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

function readPalette(): Palette {
  return {
    accent: cssColor('--accent', '#10b981'),
    accent2: cssColor('--accent-2', '#34d399'),
    danger: cssColor('--danger', '#f43f5e'),
    ink: cssColor('--ink', '#f1f5f9'),
    line: cssColor('--line', '#2a2a33'),
    muted: cssColor('--muted', '#94a3b8'),
    warn: cssColor('--warn', '#f59e0b')
  };
}

function applyCamera(camera: THREE.PerspectiveCamera, o: OrbitState): void {
  const sinPhi = Math.sin(o.phi);
  camera.position.set(
    o.target.x + o.radius * sinPhi * Math.sin(o.theta),
    o.target.y + o.radius * Math.cos(o.phi),
    o.target.z + o.radius * sinPhi * Math.cos(o.theta)
  );
  camera.lookAt(o.target);
}

function disposeObject(root: THREE.Object3D): void {
  root.traverse((child) => {
    const holder = child as unknown as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (holder.geometry) holder.geometry.dispose();
    if (holder.material) {
      const list = Array.isArray(holder.material) ? holder.material : [holder.material];
      list.forEach((material) => {
        const map = (material as THREE.SpriteMaterial).map;
        if (map) map.dispose();
        material.dispose();
      });
    }
  });
}

function makeLabel(text: string, color: THREE.Color, height: number, background?: THREE.Color): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fontSize = 40;
  const font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  if (ctx) {
    ctx.font = font;
  }
  const textWidth = ctx ? ctx.measureText(text).width : text.length * fontSize * 0.6;
  const padX = background ? 26 : 8;
  const padY = background ? 14 : 6;
  canvas.width = Math.ceil(textWidth + padX * 2);
  canvas.height = Math.ceil(fontSize + padY * 2);
  const c = canvas.getContext('2d');
  if (c) {
    if (background) {
      c.fillStyle = `#${background.getHexString()}`;
      const r = 18;
      const w = canvas.width;
      const h = canvas.height;
      c.beginPath();
      c.moveTo(r, 0);
      c.lineTo(w - r, 0);
      c.quadraticCurveTo(w, 0, w, r);
      c.lineTo(w, h - r);
      c.quadraticCurveTo(w, h, w - r, h);
      c.lineTo(r, h);
      c.quadraticCurveTo(0, h, 0, h - r);
      c.lineTo(0, r);
      c.quadraticCurveTo(0, 0, r, 0);
      c.closePath();
      c.fill();
    }
    c.font = font;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = `#${color.getHexString()}`;
    c.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(height * (canvas.width / canvas.height), height, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function makeSegments(points: number[], color: THREE.Color, opacity = 1): THREE.LineSegments {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const material = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  return new THREE.LineSegments(geometry, material);
}

function makeGrid(half: number, step: number, plane: 'xy' | 'xz', color: THREE.Color): THREE.LineSegments {
  const pts: number[] = [];
  for (let v = -half; v <= half + 1e-9; v += step) {
    if (plane === 'xy') {
      pts.push(-half, v, 0, half, v, 0, v, -half, 0, v, half, 0);
    } else {
      pts.push(-half, 0, v, half, 0, v, v, 0, -half, v, 0, half);
    }
  }
  return makeSegments(pts, color, 0.55);
}

function niceStep(span: number): number {
  const raw = span / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-6))));
  const n = raw / pow;
  const nice = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
  return nice * pow;
}

function addTube(group: THREE.Group, points: THREE.Vector3[], radius: number, color: THREE.Color): void {
  if (points.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, Math.max(8, points.length), radius, 8, false);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1 });
  group.add(new THREE.Mesh(geometry, material));
}

function addMarker(
  group: THREE.Group,
  pulses: THREE.Object3D[],
  position: THREE.Vector3,
  label: string | undefined,
  size: number,
  palette: Palette
): void {
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(size, 24, 16),
    new THREE.MeshStandardMaterial({
      color: palette.danger,
      emissive: palette.danger,
      emissiveIntensity: 0.6,
      roughness: 0.35
    })
  );
  core.position.copy(position);
  group.add(core);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(size * 1.9, 24, 16),
    new THREE.MeshBasicMaterial({ color: palette.danger, transparent: true, opacity: 0.28, depthWrite: false })
  );
  halo.position.copy(position);
  group.add(halo);
  pulses.push(halo);
  if (label) {
    const sprite = makeLabel(label, new THREE.Color('#ffffff'), size * 3.6, palette.danger);
    sprite.position.set(position.x, position.y + size * 4.4, position.z);
    group.add(sprite);
  }
}

function curveFor(p: Record<string, number>): (x: number) => number {
  const kind = Math.round(p.kind ?? 0);
  const a = p.a ?? 1;
  const b = p.b ?? 0;
  const c = p.c ?? 0;
  const d = p.d ?? 0;
  if (kind === 1) return (x) => a * x * x + b * x + c;
  if (kind === 2) return (x) => a * Math.sin((p.b ?? 1) * x);
  if (kind === 4) return (x) => a * x * x * x + b * x * x + c * x + d;
  return (x) => a * x + b;
}

function buildCartesian(
  group: THREE.Group,
  pulses: THREE.Object3D[],
  config: Visual3DConfig,
  palette: Palette
): void {
  const p = config.parameters;
  const kind = Math.round(p.kind ?? 0);
  const range = clamp(p.range ?? 6, 2, 100);
  const step = niceStep(range * 2);
  const markerSize = range * 0.032;

  if (kind === 3) {
    const a = p.a ?? 1;
    const b = p.b ?? 1;
    const grid = makeGrid(range, step, 'xz', palette.line);
    group.add(grid);
    const n = 40;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    let maxY = 0.0001;
    const heights: number[] = [];
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n; j++) {
        const x = -range + (2 * range * i) / n;
        const z = -range + (2 * range * j) / n;
        const y = clamp(a * x * x + b * z * z, -range * 2, range * 2);
        heights.push(y);
        positions.push(x, y, z);
        maxY = Math.max(maxY, Math.abs(y));
      }
    }
    const low = palette.accent;
    const high = palette.warn;
    const mix = new THREE.Color();
    heights.forEach((y) => {
      mix.copy(low).lerp(high, clamp(Math.abs(y) / maxY, 0, 1));
      colors.push(mix.r, mix.g, mix.b);
    });
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const a0 = i * (n + 1) + j;
        const b0 = a0 + 1;
        const c0 = a0 + (n + 1);
        const d0 = c0 + 1;
        indices.push(a0, b0, c0, b0, d0, c0);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const surface = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: 0.6,
        transparent: true,
        opacity: 0.85
      })
    );
    group.add(surface);
    const wire = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color: palette.ink, wireframe: true, transparent: true, opacity: 0.12 })
    );
    group.add(wire);
    group.add(makeSegments([-range, 0, 0, range, 0, 0], palette.muted));
    group.add(makeSegments([0, 0, -range, 0, 0, range], palette.muted));
    group.add(makeSegments([0, 0, 0, 0, range * 1.2, 0], palette.muted));
    const lx = makeLabel('x', palette.ink, range * 0.1);
    lx.position.set(range + range * 0.08, 0, 0);
    const lz = makeLabel('y', palette.ink, range * 0.1);
    lz.position.set(0, 0, range + range * 0.08);
    const ly = makeLabel('z', palette.ink, range * 0.1);
    ly.position.set(0, range * 1.28, 0);
    group.add(lx, lz, ly);
    if (config.highlightErrorPoint) {
      const [hx, hy, hz] = config.highlightErrorPoint;
      addMarker(group, pulses, new THREE.Vector3(hx, hy, hz), config.labelError, markerSize, palette);
    }
    return;
  }

  group.add(makeGrid(range, step, 'xy', palette.line));
  group.add(makeSegments([-range, 0, 0, range, 0, 0], palette.muted));
  group.add(makeSegments([0, -range, 0, 0, range, 0], palette.muted));
  const lx = makeLabel('x', palette.ink, range * 0.1);
  lx.position.set(range + range * 0.08, 0, 0);
  const ly = makeLabel('y', palette.ink, range * 0.1);
  ly.position.set(0, range + range * 0.08, 0);
  group.add(lx, ly);
  for (let v = step; v <= range + 1e-9; v += step) {
    for (const sign of [-1, 1]) {
      const tx = makeLabel(formatNumber(sign * v), palette.muted, range * 0.065);
      tx.position.set(sign * v, -range * 0.07, 0);
      group.add(tx);
      const ty = makeLabel(formatNumber(sign * v), palette.muted, range * 0.065);
      ty.position.set(-range * 0.07 - String(v).length * range * 0.012, sign * v, 0);
      group.add(ty);
    }
  }

  const fn = curveFor(p);
  const yLimit = range * 1.15;
  const samples = 240;
  let current: THREE.Vector3[] = [];
  const flush = () => {
    addTube(group, current, range * 0.0105, palette.accent);
    current = [];
  };
  for (let i = 0; i <= samples; i++) {
    const x = -range + (2 * range * i) / samples;
    const y = fn(x);
    if (Number.isFinite(y) && Math.abs(y) <= yLimit) {
      current.push(new THREE.Vector3(x, y, 0));
    } else {
      flush();
    }
  }
  flush();

  if (kind === 0 && p.level !== undefined && Math.abs(p.level) > 1e-9 && Math.abs(p.level) <= yLimit) {
    addTube(
      group,
      [new THREE.Vector3(-range, p.level, 0), new THREE.Vector3(range, p.level, 0)],
      range * 0.006,
      palette.warn
    );
    const lbl = makeLabel(`y = ${formatNumber(p.level)}`, palette.warn, range * 0.08);
    lbl.position.set(range * 0.82, p.level + range * 0.07, 0);
    group.add(lbl);
  }

  if (config.highlightErrorPoint) {
    const [hx, hy] = config.highlightErrorPoint;
    const clampedY = clamp(hy, -yLimit, yLimit);
    group.add(makeSegments([hx, 0, 0, hx, clampedY, 0], palette.danger, 0.8));
    addMarker(group, pulses, new THREE.Vector3(hx, clampedY, 0), config.labelError, markerSize, palette);
  }
}

function buildSolid(
  group: THREE.Group,
  pulses: THREE.Object3D[],
  config: Visual3DConfig,
  palette: Palette
): void {
  const p = config.parameters;
  const kind = Math.round(p.kind ?? 0);
  let geometry: THREE.BufferGeometry;
  let height = 3;
  const labels: Array<{ text: string; at: THREE.Vector3 }> = [];
  if (kind === 1) {
    const r = clamp(p.radius ?? 2, 0.2, 20);
    height = clamp(p.height ?? 4, 0.2, 20);
    geometry = new THREE.CylinderGeometry(r, r, height, 48);
    labels.push({ text: `r = ${formatNumber(r)}`, at: new THREE.Vector3(r * 0.55, height + 0.5, 0) });
    labels.push({ text: `h = ${formatNumber(height)}`, at: new THREE.Vector3(r + 0.9, height / 2, 0) });
    group.add(makeSegments([0, height, 0, r, height, 0], palette.warn));
  } else if (kind === 2) {
    const r = clamp(p.radius ?? 2, 0.2, 20);
    height = r * 2;
    geometry = new THREE.SphereGeometry(r, 48, 32);
    labels.push({ text: `r = ${formatNumber(r)}`, at: new THREE.Vector3(r * 0.6, r + 0.4, 0) });
    group.add(makeSegments([0, r, 0, r, r, 0], palette.warn));
  } else if (kind === 3) {
    const r = clamp(p.radius ?? 2, 0.2, 20);
    height = clamp(p.height ?? 4, 0.2, 20);
    geometry = new THREE.ConeGeometry(r, height, 48);
    labels.push({ text: `r = ${formatNumber(r)}`, at: new THREE.Vector3(r * 0.5, -0.5, r * 0.5) });
    labels.push({ text: `h = ${formatNumber(height)}`, at: new THREE.Vector3(r * 0.4, height / 2, 0) });
  } else if (kind === 4) {
    const w = clamp(p.width ?? 4, 0.2, 20);
    height = clamp(p.height ?? 3, 0.2, 20);
    const d = clamp(p.depth ?? 2, 0.2, 20);
    geometry = new THREE.BoxGeometry(w, height, d);
    labels.push({ text: `a = ${formatNumber(w)}`, at: new THREE.Vector3(0, -0.5, d / 2 + 0.6) });
    labels.push({ text: `h = ${formatNumber(height)}`, at: new THREE.Vector3(w / 2 + 0.8, height / 2, d / 2) });
    labels.push({ text: `b = ${formatNumber(d)}`, at: new THREE.Vector3(w / 2 + 0.6, -0.5, 0) });
  } else {
    const s = clamp(p.side ?? 3, 0.2, 20);
    height = s;
    geometry = new THREE.BoxGeometry(s, s, s);
    labels.push({ text: `l = ${formatNumber(s)}`, at: new THREE.Vector3(0, -0.5, s / 2 + 0.6) });
  }
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: palette.accent,
      transparent: true,
      opacity: 0.5,
      roughness: 0.5,
      metalness: 0.1,
      side: THREE.DoubleSide
    })
  );
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, 25),
    new THREE.LineBasicMaterial({ color: palette.ink })
  );
  mesh.position.y = height / 2;
  edges.position.y = height / 2;
  group.add(mesh, edges);
  const extent = Math.max(height, 4) * 1.4;
  group.add(makeGrid(Math.ceil(extent), 1, 'xz', palette.line));
  labels.forEach((l) => {
    const sprite = makeLabel(l.text, palette.ink, Math.max(0.55, height * 0.14));
    sprite.position.copy(l.at);
    group.add(sprite);
  });
  if (config.highlightErrorPoint) {
    const [hx, hy, hz] = config.highlightErrorPoint;
    addMarker(group, pulses, new THREE.Vector3(hx, hy, hz), config.labelError, Math.max(0.16, height * 0.045), palette);
  }
}

function mathToScene(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, z, -y);
}

function buildVectors(
  group: THREE.Group,
  pulses: THREE.Object3D[],
  config: Visual3DConfig,
  palette: Palette
): void {
  const p = config.parameters;
  const a = mathToScene(p.ax ?? 1, p.ay ?? 0, p.az ?? 0);
  const b = mathToScene(p.bx ?? 0, p.by ?? 1, p.bz ?? 0);
  const hasW = p.wx !== undefined || p.wy !== undefined || p.wz !== undefined;
  const w = mathToScene(p.wx ?? 0, p.wy ?? 0, p.wz ?? 0);
  const ext = Math.max(2, ...[a, b, w, a.clone().add(b)].flatMap((v) => [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)]));
  const axisLen = Math.ceil(ext * 1.25);
  group.add(makeGrid(axisLen, Math.max(1, Math.round(axisLen / 6)), 'xz', palette.line));
  group.add(makeSegments([-axisLen, 0, 0, axisLen, 0, 0], palette.muted));
  group.add(makeSegments([0, -axisLen, 0, 0, axisLen, 0], palette.muted));
  group.add(makeSegments([0, 0, -axisLen, 0, 0, axisLen], palette.muted));
  const labelSize = axisLen * 0.08;
  const lx = makeLabel('x', palette.ink, labelSize);
  lx.position.set(axisLen + labelSize, 0, 0);
  const ly = makeLabel('y', palette.ink, labelSize);
  ly.position.set(0, 0, -axisLen - labelSize);
  const lz = makeLabel('z', palette.ink, labelSize);
  lz.position.set(0, axisLen + labelSize, 0);
  group.add(lx, ly, lz);

  const addArrow = (vec: THREE.Vector3, color: THREE.Color, text: string, labelColor: THREE.Color) => {
    const length = vec.length();
    if (length < 1e-6) return;
    const head = clamp(length * 0.16, 0.25, 1.1);
    group.add(
      new THREE.ArrowHelper(vec.clone().normalize(), new THREE.Vector3(0, 0, 0), length, color.getHex(), head, head * 0.55)
    );
    const sprite = makeLabel(text, labelColor, labelSize * 1.15);
    sprite.position.copy(vec.clone().multiplyScalar(1.07)).add(new THREE.Vector3(0, labelSize * 0.9, 0));
    group.add(sprite);
  };

  addArrow(a, palette.accent, 'a', palette.accent);
  addArrow(b, palette.warn, 'b', palette.warn);
  if (hasW) addArrow(w, palette.danger, 'w', palette.danger);

  if ((p.showPlane ?? 0) >= 1) {
    const corners = [new THREE.Vector3(0, 0, 0), a.clone(), a.clone().add(b), b.clone()];
    const geometry = new THREE.BufferGeometry();
    const verts: number[] = [];
    [0, 1, 2, 0, 2, 3].forEach((i) => verts.push(corners[i].x, corners[i].y, corners[i].z));
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geometry.computeVertexNormals();
    group.add(
      new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({
          color: palette.accent,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      )
    );
    const outline: number[] = [];
    for (let i = 0; i < 4; i++) {
      const s = corners[i];
      const e = corners[(i + 1) % 4];
      outline.push(s.x, s.y, s.z, e.x, e.y, e.z);
    }
    group.add(makeSegments(outline, palette.accent, 0.7));
  }

  if (config.highlightErrorPoint) {
    const [hx, hy, hz] = config.highlightErrorPoint;
    addMarker(group, pulses, mathToScene(hx, hy, hz), config.labelError, axisLen * 0.035, palette);
  }
}

function buildFractions(
  group: THREE.Group,
  pulses: THREE.Object3D[],
  config: Visual3DConfig,
  palette: Palette
): void {
  const p = config.parameters;
  const totalW = 6;
  const height = 0.8;
  const depth = 0.8;
  const gap = 0.07;
  const den = (v: number | undefined, fallback: number) => clamp(Math.round(v ?? fallback), 1, 12);
  const den1 = den(p.den1, 2);
  const den2 = den(p.den2, 3);
  const num1 = clamp(Math.round(p.num1 ?? 1), 0, den1);
  const num2 = clamp(Math.round(p.num2 ?? 1), 0, den2);
  const rows: Array<{ num: number; den: number; color: THREE.Color; label: string }> = [
    { num: 1, den: 1, color: palette.muted, label: '1' },
    { num: num1, den: den1, color: palette.accent, label: `${num1}/${den1}` },
    { num: num2, den: den2, color: palette.warn, label: `${num2}/${den2}` }
  ];
  let wrongRow = -1;
  if (p.wrongDen !== undefined && p.wrongDen > 0) {
    const wd = den(p.wrongDen, 5);
    const wn = clamp(Math.round(p.wrongNum ?? 1), 0, wd);
    rows.push({ num: wn, den: wd, color: palette.danger, label: `${wn}/${wd}` });
    wrongRow = rows.length - 1;
  }
  const spacing = 1.6;
  const zOf = (r: number) => (r - (rows.length - 1) / 2) * spacing;
  rows.forEach((row, r) => {
    const cell = totalW / row.den;
    for (let i = 0; i < row.den; i++) {
      const filled = i < row.num;
      const geometry = new THREE.BoxGeometry(cell - gap, height, depth);
      const material = new THREE.MeshStandardMaterial({
        color: filled ? row.color : palette.line,
        transparent: !filled,
        opacity: filled ? 1 : 0.35,
        roughness: 0.5,
        metalness: 0.05
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(-totalW / 2 + (i + 0.5) * cell, height / 2, zOf(r));
      group.add(mesh);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.55 })
      );
      edges.position.copy(mesh.position);
      group.add(edges);
    }
    const label = makeLabel(row.label, row.color, 0.75);
    label.position.set(-totalW / 2 - 1.1, height / 2, zOf(r));
    group.add(label);
  });
  group.add(makeGrid(5, 1, 'xz', palette.line));
  if (config.highlightErrorPoint) {
    const fx = clamp(config.highlightErrorPoint[0], 0, 1);
    const rowIndex = wrongRow >= 0 ? wrongRow : rows.length - 1;
    addMarker(
      group,
      pulses,
      new THREE.Vector3(-totalW / 2 + fx * totalW, height + 0.45, zOf(rowIndex)),
      config.labelError,
      0.2,
      palette
    );
  }
}

function buildContent(
  group: THREE.Group,
  pulses: THREE.Object3D[],
  config: Visual3DConfig,
  palette: Palette
): void {
  switch (config.sceneType) {
    case 'geometric_solid':
      buildSolid(group, pulses, config, palette);
      break;
    case 'vector_space':
      buildVectors(group, pulses, config, palette);
      break;
    case 'fraction_blocks':
      buildFractions(group, pulses, config, palette);
      break;
    default:
      buildCartesian(group, pulses, config, palette);
  }
}

function defaultView(config: Visual3DConfig): { theta: number; phi: number } {
  if (config.sceneType === 'cartesian_plot') {
    return Math.round(config.parameters.kind ?? 0) === 3 ? { theta: 0.8, phi: 1.0 } : { theta: 0.28, phi: 1.3 };
  }
  if (config.sceneType === 'fraction_blocks') return { theta: 0.3, phi: 0.95 };
  return { theta: 0.75, phi: 1.05 };
}

interface SliderSpec {
  min: number;
  max: number;
  step: number;
}

function sliderSpec(sceneType: Visual3DConfig['sceneType'], key: string, value: number): SliderSpec | null {
  if (key === 'kind' || key === 'range' || key === 'showPlane') return null;
  if (sceneType === 'fraction_blocks') {
    if (key.startsWith('den') || key === 'wrongDen') return { min: 1, max: 12, step: 1 };
    return { min: 0, max: 12, step: 1 };
  }
  if (sceneType === 'geometric_solid') return { min: 0.5, max: 10, step: 0.5 };
  const span = Math.max(10, Math.ceil(Math.abs(value) * 2));
  return { min: -span, max: span, step: 0.5 };
}

interface MathVisualizer3DProps {
  config: Visual3DConfig | null;
  className?: string;
  height?: number;
}

export default function MathVisualizer3D({ config, className = '', height = 340 }: MathVisualizer3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [themeTick, setThemeTick] = useState(0);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [showParams, setShowParams] = useState(false);

  const configKey = config ? JSON.stringify(config) : '';

  useEffect(() => {
    setOverrides({});
  }, [configKey]);

  const effective = useMemo<Visual3DConfig | null>(() => {
    if (!config) return null;
    return { ...config, parameters: { ...config.parameters, ...overrides } };
  }, [config, overrides]);

  useEffect(() => {
    const observer = new MutationObserver(() => setThemeTick((t) => t + 1));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!config) return undefined;
    const mount = mountRef.current;
    if (!mount) return undefined;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const canvas = renderer.domElement;
    canvas.className = 'canvas-3d';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Modelo 3D interactivo: arrastra para rotar y usa la rueda o pellizca para acercar');
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
    scene.add(new THREE.AmbientLight(0xffffff, 1.05));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(6, 12, 9);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.6);
    fill.position.set(-8, 4, -6);
    scene.add(fill);
    const content = new THREE.Group();
    scene.add(content);

    const orbit: OrbitState = {
      theta: 0.6,
      phi: 1.1,
      radius: 18,
      target: new THREE.Vector3(),
      minRadius: 2,
      maxRadius: 120
    };
    const engine: Engine = {
      renderer,
      scene,
      camera,
      content,
      orbit,
      home: { theta: 0.6, phi: 1.1, radius: 18, target: new THREE.Vector3() },
      pulses: [],
      sceneKey: ''
    };
    engineRef.current = engine;

    const resize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDistance = 0;
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        return;
      }
      if (pointers.size === 2) {
        const [p1, p2] = Array.from(pointers.values());
        pinchDistance = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      }
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const next = { x: e.clientX, y: e.clientY };
      if (pointers.size === 1) {
        orbit.theta -= (next.x - prev.x) * 0.008;
        orbit.phi = clamp(orbit.phi - (next.y - prev.y) * 0.008, 0.08, Math.PI - 0.08);
      } else if (pointers.size === 2) {
        pointers.set(e.pointerId, next);
        const [p1, p2] = Array.from(pointers.values());
        const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        if (pinchDistance > 0 && dist > 0) {
          orbit.radius = clamp(orbit.radius * (pinchDistance / dist), orbit.minRadius, orbit.maxRadius);
        }
        pinchDistance = dist;
      }
      pointers.set(e.pointerId, next);
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinchDistance = 0;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        return;
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbit.radius = clamp(orbit.radius * (1 + e.deltaY * 0.0012), orbit.minRadius, orbit.maxRadius);
    };
    const onDouble = () => {
      orbit.theta = engine.home.theta;
      orbit.phi = engine.home.phi;
      orbit.radius = engine.home.radius;
      orbit.target.copy(engine.home.target);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDouble);

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const t = clock.getElapsedTime();
      if (!reduceMotion) {
        engine.pulses.forEach((obj) => {
          const s = 1 + 0.28 * Math.sin(t * 4);
          obj.scale.setScalar(s);
        });
      }
      applyCamera(camera, orbit);
      renderer.render(scene, camera);
    });

    setEngineReady(true);

    return () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDouble);
      disposeObject(content);
      content.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      if (canvas.parentElement === mount) mount.removeChild(canvas);
      engineRef.current = null;
      setEngineReady(false);
    };
  }, [config === null]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !effective) return;
    disposeObject(engine.content);
    engine.content.clear();
    engine.pulses = [];
    const palette = readPalette();
    buildContent(engine.content, engine.pulses, effective, palette);

    const sceneKey = `${effective.sceneType}:${Math.round(effective.parameters.kind ?? 0)}`;
    const box = new THREE.Box3().setFromObject(engine.content);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxSide = Math.max(size.x, size.y, size.z, 1);
    const radius = maxSide * 1.75 + 2;
    if (engine.sceneKey !== sceneKey) {
      const view = defaultView(effective);
      engine.orbit.theta = view.theta;
      engine.orbit.phi = view.phi;
      engine.orbit.radius = radius;
      engine.orbit.target.copy(center);
      engine.sceneKey = sceneKey;
    }
    engine.orbit.minRadius = Math.max(1.2, maxSide * 0.25);
    engine.orbit.maxRadius = maxSide * 6 + 10;
    const view = defaultView(effective);
    engine.home = { theta: view.theta, phi: view.phi, radius, target: center.clone() };
  }, [effective, engineReady, themeTick]);

  const resetView = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.orbit.theta = engine.home.theta;
    engine.orbit.phi = engine.home.phi;
    engine.orbit.radius = engine.home.radius;
    engine.orbit.target.copy(engine.home.target);
  };

  if (!config) {
    return (
      <div
        className={`card flex flex-col items-center justify-center gap-2 p-6 text-center ${className}`}
        style={{ minHeight: height }}
      >
        <Box size={28} aria-hidden="true" style={{ color: 'var(--accent)' }} />
        <p className="text-sm font-bold">Aún no hay modelo 3D activo</p>
        <p className="max-w-xs text-xs text-muted">
          Sube un apunte, activa el Modo Demo o pídele al tutor: «visualiza esto en 3D».
        </p>
      </div>
    );
  }

  const paramKeys = Object.keys(config.parameters)
    .map((key) => ({ key, spec: sliderSpec(config.sceneType, key, config.parameters[key]) }))
    .filter((entry): entry is { key: string; spec: SliderSpec } => entry.spec !== null);

  return (
    <section className={`card overflow-hidden ${className}`} aria-label="Visualizador 3D">
      <header className="flex items-start gap-2 border-b border-line px-3 py-2">
        <Box size={16} aria-hidden="true" className="mt-1 shrink-0" style={{ color: 'var(--accent)' }} />
        <div className="min-w-0 flex-1">
          <MathText as="p" text={config.title} className="truncate text-sm font-extrabold" />
          {config.formula && (
            <MathText as="p" text={`$${config.formula}$`} className="text-xs text-muted" />
          )}
        </div>
        <button type="button" className="btn btn-ghost !min-h-8 !px-2.5 !py-1" onClick={resetView} title="Restablecer vista">
          <RotateCcw size={14} aria-hidden="true" />
          <span className="hidden sm:inline">Vista</span>
        </button>
        {paramKeys.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost !min-h-8 !px-2.5 !py-1"
            onClick={() => setShowParams((v) => !v)}
            aria-expanded={showParams}
            title="Ajustar parámetros"
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Parámetros</span>
          </button>
        )}
      </header>

      <div className="relative" style={{ height }}>
        <div ref={mountRef} className="absolute inset-0" />
        {webglFailed && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted">
            Tu navegador no pudo iniciar WebGL. El resto de la app sigue funcionando en modo texto.
          </div>
        )}
        {config.labelError && (
          <div
            className="pointer-events-none absolute bottom-2 left-2 flex max-w-[85%] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: 'var(--danger)', color: '#ffffff' }}
          >
            <span aria-hidden="true">●</span>
            <span className="truncate">{config.labelError}</span>
          </div>
        )}
        <div className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-card-2 px-2 py-0.5 text-[0.65rem] text-muted">
          Arrastra · rueda/pellizco · doble toque
        </div>
      </div>

      {showParams && paramKeys.length > 0 && (
        <div className="grid grid-cols-1 gap-x-4 gap-y-2 border-t border-line p-3 sm:grid-cols-2">
          {paramKeys.map(({ key, spec }) => {
            const value = overrides[key] ?? config.parameters[key];
            return (
              <label key={key} className="flex items-center gap-2 text-xs font-bold">
                <span className="w-14 shrink-0 font-mono text-muted">{key}</span>
                <input
                  type="range"
                  min={spec.min}
                  max={spec.max}
                  step={spec.step}
                  value={clamp(value, spec.min, spec.max)}
                  onChange={(e) => setOverrides((prev) => ({ ...prev, [key]: parseFloat(e.target.value) }))}
                  className="h-2 flex-1 cursor-pointer accent-[var(--accent)]"
                />
                <span className="w-10 text-right font-mono tabular-nums">{formatNumber(value)}</span>
              </label>
            );
          })}
          {Object.keys(overrides).length > 0 && (
            <button type="button" className="btn btn-ghost !min-h-8 sm:col-span-2" onClick={() => setOverrides({})}>
              Restaurar valores del tutor
            </button>
          )}
        </div>
      )}
    </section>
  );
}
