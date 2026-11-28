import type { CarLook } from '../avatar/look';

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, w, h);
  }
}

export function drawCar(ctx: CanvasRenderingContext2D, x: number, y: number, look: CarLook, scale = 1, lift = 0): void {
  ctx.save();
  if (lift > 0) {
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(x - 11, y - 14 + 12, 24, 40);
  }
  ctx.translate(x, y - lift);
  ctx.scale(scale * (1 + lift / 90), scale * (1 + lift / 90));
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.fillRect(-12, -18, 28, 44);
  ctx.fillStyle = look.wheels;
  rr(ctx, -17, -15, 6, 13, 2);
  rr(ctx, 11, -15, 6, 13, 2);
  rr(ctx, -17, 8, 6, 13, 2);
  rr(ctx, 11, 8, 6, 13, 2);
  if (look.spoiler !== 'none') {
    ctx.fillStyle = '#111827';
    const w = look.spoiler === 'big' ? 32 : 22;
    ctx.fillRect(-w / 2, 20, w, look.spoiler === 'big' ? 5 : 3);
  }
  ctx.fillStyle = look.color;
  rr(ctx, -13, -22, 26, 44, 7);
  ctx.fillStyle = look.decalColor;
  if (look.decal === 'stripes') {
    ctx.fillRect(-5, -22, 3, 44);
    ctx.fillRect(2, -22, 3, 44);
  } else if (look.decal === 'dots') {
    for (const [dx, dy] of [[-8, -14], [8, -14], [-8, 14], [8, 14], [0, 2]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (look.decal === 'flame') {
    ctx.beginPath();
    ctx.moveTo(-11, 21);
    ctx.lineTo(-7, 8);
    ctx.lineTo(-3, 13);
    ctx.lineTo(0, 3);
    ctx.lineTo(3, 13);
    ctx.lineTo(7, 8);
    ctx.lineTo(11, 21);
    ctx.closePath();
    ctx.fill();
  } else if (look.decal === 'star') {
    for (const [dx, dy] of [[-6, -12], [6, 0], [-5, 12]]) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI / 5) * i - Math.PI / 2;
        const rad = i % 2 ? 1.8 : 4;
        ctx.lineTo(dx + Math.cos(ang) * rad, dy + Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(10,10,14,.85)';
  ctx.fillRect(-9, -10, 18, 11);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-10, -21, 5, 3);
  ctx.fillRect(5, -21, 5, 3);
  ctx.restore();
}

export function drawBot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, scale = 0.95): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.fillRect(-12, -18, 28, 44);
  ctx.fillStyle = color;
  rr(ctx, -13, -22, 26, 44, 7);
  ctx.fillStyle = 'rgba(10,10,14,.85)';
  ctx.fillRect(-9, -10, 18, 11);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-10, -21, 5, 3);
  ctx.fillRect(5, -21, 5, 3);
  ctx.restore();
}
