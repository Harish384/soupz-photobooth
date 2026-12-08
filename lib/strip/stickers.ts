// =====================================================================
//  Little drawings: hearts, stars, strawberries, cats, planes, paws…
//  Each one is designed around the point (0,0) at a small size.
//  ctx.translate moves it into place, ctx.scale makes it bigger/smaller,
//  and ctx.save()/ctx.restore() put the "pen" back the way it was.
// =====================================================================

export type Ctx = CanvasRenderingContext2D;

/** Run a drawing with (0,0) moved to (x, y), scaled by s and turned by `turn` radians. */
export function at(ctx: Ctx, x: number, y: number, s: number, turn: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(s, s);
  draw();
  ctx.restore();
}

export function heart(ctx: Ctx, color: string) {
  ctx.beginPath();
  ctx.moveTo(0, 24);                               // bottom tip
  ctx.bezierCurveTo(-34, 2, -24, -26, 0, -10);     // left bump
  ctx.bezierCurveTo(24, -26, 34, 2, 0, 24);        // right bump
  ctx.fillStyle = color;
  ctx.fill();
}

export function star(ctx: Ctx, color: string) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {                   // 10 points: outer, inner, outer, inner…
    const r = i % 2 === 0 ? 24 : 11;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.lineJoin = "round";
  ctx.lineWidth = 6;                               // a thick stroke in the same colour = rounded tips
  ctx.strokeStyle = color;
  ctx.fill();
  ctx.stroke();
}

/** A 4-point sparkle ✦ */
export function sparkle(ctx: Ctx, color: string) {
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.quadraticCurveTo(3, -3, 22, 0);
  ctx.quadraticCurveTo(3, 3, 0, 22);
  ctx.quadraticCurveTo(-3, 3, -22, 0);
  ctx.quadraticCurveTo(-3, -3, 0, -22);
  ctx.fillStyle = color;
  ctx.fill();
}

export function strawberry(ctx: Ctx, color: string) {
  ctx.beginPath();                                 // the berry
  ctx.moveTo(0, 22);
  ctx.bezierCurveTo(-24, 6, -22, -14, 0, -12);
  ctx.bezierCurveTo(22, -14, 24, 6, 0, 22);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";                       // seeds
  for (const [x, y] of [[-8, -3], [0, -5], [8, -3], [-5, 5], [5, 5], [0, 12]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 1.6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#5c9a3a";                       // leaves
  for (const [x, y, a] of [[-7, -14, -0.5], [7, -14, 0.5], [0, -17, 0]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 3.2, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function catFace(ctx: Ctx, color: string, ink: string) {
  ctx.fillStyle = color;
  ctx.beginPath();                                 // ears
  ctx.moveTo(-22, -6); ctx.lineTo(-18, -28); ctx.lineTo(-4, -16); ctx.closePath();
  ctx.moveTo(22, -6); ctx.lineTo(18, -28); ctx.lineTo(4, -16); ctx.closePath();
  ctx.fill();
  ctx.beginPath();                                 // head
  ctx.ellipse(0, 2, 25, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ink;                             // eyes
  ctx.beginPath(); ctx.arc(-9, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f2789f";                       // nose
  ctx.beginPath(); ctx.moveTo(-3.5, 7); ctx.lineTo(3.5, 7); ctx.lineTo(0, 11); ctx.closePath(); ctx.fill();
}

export function paw(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(0, 6, 10, 8.5, 0, 0, Math.PI * 2); ctx.fill();  // main pad
  for (const [x, y] of [[-11, -5], [-4, -12], [4, -12], [11, -5]]) {           // 4 toes
    ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
  }
}

/** A cat ear sitting on top of a frame. dir = -1 mirrors it for the right-hand ear. */
export function catEar(ctx: Ctx, dir: 1 | -1, color: string) {
  ctx.scale(dir, 1);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-18, -23); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f7b6c4";                       // pink inside
  ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-14, -13); ctx.lineTo(1, 0); ctx.closePath(); ctx.fill();
}

/** A plane seen from above, pointing right. */
export function plane(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(26, 0); ctx.lineTo(10, -4); ctx.lineTo(-2, -22); ctx.lineTo(-8, -22); ctx.lineTo(0, -4);
  ctx.lineTo(-16, -4); ctx.lineTo(-22, -12); ctx.lineTo(-26, -12); ctx.lineTo(-22, 0); ctx.lineTo(-26, 12);
  ctx.lineTo(-22, 12); ctx.lineTo(-16, 4); ctx.lineTo(0, 4); ctx.lineTo(-8, 22); ctx.lineTo(-2, 22);
  ctx.lineTo(10, 4); ctx.closePath();
  ctx.fill();
}

/** A filled rectangle with rounded corners. */
export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);                       // very old browsers: square corners
  ctx.fill();
}
