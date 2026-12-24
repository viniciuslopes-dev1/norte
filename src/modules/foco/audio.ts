/** Sons gerados na hora com WebAudio: aviso de fim e ambientes em laço contínuo. */
export type Ambiente = 'nenhum' | 'chuva' | 'marrom' | 'mar';
let ctx: AudioContext | null = null;
/** Chamar dentro de um toque: é quando o navegador libera áudio. */
export function unlock() {
  try { ctx ??= new AudioContext(); if (ctx.state !== 'running') void ctx.resume(); } catch { ctx = null; }
}

/** Duas ou três notas de sino, subindo ao fim do foco e descendo ao fim da pausa. */
export function chime(up: boolean) {
  if (ctx?.state !== 'running') return;
  const c = ctx, t0 = c.currentTime + .03;
  (up ? [523.25, 659.25, 783.99] : [783.99, 587.33]).forEach((f, i) => [1, 2.01].forEach((h, j) => {
    const o = c.createOscillator(), g = c.createGain(), t = t0 + i * .28;
    o.frequency.value = f * h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(j ? .04 : .16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1.8);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.9);
  }));
}

/** Ruído em laço sem emenda: o excedente do fim é fundido no começo. */
function noise(c: AudioContext, kind: 'branco' | 'marrom', drops = 0) {
  const n = c.sampleRate * 8, fade = c.sampleRate >> 1, raw = new Float32Array(n + fade); let b = 0;
  for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; raw[i] = kind === 'branco' ? w * .3 : (b = (b + .02 * w) / 1.02) * 3.5; }
  const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); d.set(raw.subarray(0, n));
  for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k); }
  for (let k = 0; k < drops; k++) {
    const at = Math.floor(Math.random() * n), f = 1500 + Math.random() * 3500, a = .1 + Math.random() * .3, len = c.sampleRate * .025;
    for (let i = 0; i < len; i++) d[(at + i) % n] += a * Math.exp(-i / len * 6) * Math.sin(2 * Math.PI * f * i / c.sampleRate);
  }
  return buf;
}
function build(c: AudioContext, kind: Exclude<Ambiente, 'nenhum'>) {
  const out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
  const src = c.createBufferSource(); src.loop = true; src.buffer = noise(c, kind === 'chuva' ? 'branco' : 'marrom', kind === 'chuva' ? 320 : 0);
  const low = c.createBiquadFilter(); low.type = 'lowpass'; const nodes: AudioScheduledSourceNode[] = [src];
  if (kind === 'marrom') { low.frequency.value = 520; src.connect(low).connect(out); }
  if (kind === 'chuva') { const hi = c.createBiquadFilter(); hi.type = 'highpass'; hi.frequency.value = 450; low.frequency.value = 5200; src.connect(hi).connect(low).connect(out); }
  if (kind === 'mar') {
    // ondas: volume e brilho sobem e descem em ritmos que não coincidem
    const swell = c.createGain(); swell.gain.value = .75; low.frequency.value = 700; src.connect(low).connect(swell).connect(out);
    for (const [hz, amt, p] of [[.09, .45, swell.gain], [.057, .2, swell.gain], [.09, 420, low.frequency]] as const) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.value = amt; o.connect(g).connect(p); nodes.push(o); }
  }
  nodes.forEach((x) => x.start()); return { kind, out, nodes };
}
let playing: ReturnType<typeof build> | null = null;
export function ambience(kind: Ambiente, volume: number) {
  if (playing && playing.kind !== kind) {
    const { out, nodes } = playing; playing = null;
    out.gain.setTargetAtTime(0, ctx!.currentTime, .25); setTimeout(() => { nodes.forEach((x) => x.stop()); out.disconnect(); }, 1500);
  }
  if (kind === 'nenhum' || !ctx) return;
  playing ??= build(ctx, kind);
  playing.out.gain.setTargetAtTime(volume * volume * .8, ctx.currentTime, .3);
}
