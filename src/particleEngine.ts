import type { ParticleConfig } from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  rotation: number;
  spin: number;
  hueMix: number;
  wobble: number;
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function randomDirection(deg: number) {
  return (deg * Math.PI) / 180;
}

function makeParticle(config: ParticleConfig, width: number, height: number): Particle {
  const life = Math.max(0.5, config.生命周期 + randomBetween(-config.生命周期波动, config.生命周期波动));
  const size = Math.max(1, config.粒子大小 + randomBetween(-config.大小波动, config.大小波动));
  const angle = randomDirection(randomBetween(-config.角度扩散 / 2, config.角度扩散 / 2));
  const speed = Math.max(0.1, config.初速度 + randomBetween(-config.速度波动, config.速度波动));
  const baseX = width / 2;
  const baseY = height / 2;
  let x = baseX;
  let y = baseY;
  if (config.发射区域 === '顶部') {
    x = randomBetween(0, width);
    y = -10;
  } else if (config.发射区域 === '底部') {
    x = randomBetween(0, width);
    y = height + 10;
  } else if (config.发射区域 === '圆环') {
    const t = Math.random() * Math.PI * 2;
    x = baseX + Math.cos(t) * config.发射半径;
    y = baseY + Math.sin(t) * config.发射半径;
  } else if (config.发射区域 === '边界') {
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) {
      x = randomBetween(0, width);
      y = -10;
    } else if (edge === 1) {
      x = width + 10;
      y = randomBetween(0, height);
    } else if (edge === 2) {
      x = randomBetween(0, width);
      y = height + 10;
    } else {
      x = -10;
      y = randomBetween(0, height);
    }
  } else {
    x = baseX + randomBetween(-config.发射半径, config.发射半径);
    y = baseY + randomBetween(-config.发射半径, config.发射半径);
  }
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    age: 0,
    life,
    size,
    rotation: randomBetween(0, Math.PI * 2),
    spin: randomBetween(-config.旋转速度, config.旋转速度),
    hueMix: Math.random(),
    wobble: randomBetween(-0.4, 0.4),
  };
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: ParticleConfig['形状'],
  x: number,
  y: number,
  size: number,
) {
  if (shape === '方形') {
    ctx.beginPath();
    ctx.rect(-size / 2, -size / 2, size, size);
    ctx.fill();
    return;
  }
  if (shape === '三角形') {
    ctx.beginPath();
    ctx.moveTo(0, -size / 2);
    ctx.lineTo(size / 2, size / 2);
    ctx.lineTo(-size / 2, size / 2);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (shape === '星形') {
    const outer = size / 2;
    const inner = outer * 0.45;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
  ctx.fill();
}

export class ParticleEngine {
  private particles: Particle[] = [];
  private spawnBudget = 0;
  private running = false;
  private lastTime = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private config: ParticleConfig,
  ) {}

  setConfig(config: ParticleConfig) {
    this.config = config;
  }

  resize(width: number, height: number) {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  start() {
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }

  stop() {
    this.running = false;
  }

  reset() {
    this.particles = [];
    this.spawnBudget = 0;
    this.clear();
  }

  getParticleCount() {
    return this.particles.length;
  }

  getRunning() {
    return this.running;
  }

  private tick = (time: number) => {
    if (!this.running) {
      return;
    }
    const delta = Math.min(0.05, (time - this.lastTime) / 1000);
    this.lastTime = time;
    this.step(delta);
    requestAnimationFrame(this.tick);
  };

  private step(delta: number) {
    const { width, height } = this.canvas.getBoundingClientRect();
    const ctx = this.canvas.getContext('2d');
    if (!ctx || width === 0 || height === 0) {
      return;
    }
    const scale = Math.max(1, window.devicePixelRatio || 1);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = this.config.背景色;
    ctx.fillRect(0, 0, width, height);
    this.renderBackdrop(ctx, width, height);

    this.spawnBudget += this.config.发射速率 * delta;
    while (this.spawnBudget >= 1 && this.particles.length < this.config.粒子数量) {
      this.particles.push(makeParticle(this.config, width, height));
      this.spawnBudget -= 1;
    }

    const nextParticles: Particle[] = [];
    for (const particle of this.particles) {
      particle.age += delta;
      if (particle.age >= particle.life) {
        continue;
      }
      particle.vx *= 1 - this.config.阻力;
      particle.vy *= 1 - this.config.阻力;
      particle.vy += this.config.重力;
      particle.x += particle.vx * 60 * delta;
      particle.y += particle.vy * 60 * delta;
      particle.rotation += particle.spin * delta;
      nextParticles.push(particle);
      this.renderParticle(ctx, particle);
    }
    this.particles = nextParticles;
  }

  private renderBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, 'rgba(255,255,255,0.02)');
    gradient.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.arc(width * 0.2, height * 0.24, 120, 0, Math.PI * 2);
    ctx.arc(width * 0.76, height * 0.68, 180, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderParticle(ctx: CanvasRenderingContext2D, particle: Particle) {
    const opacity = Math.max(0, 1 - particle.age / particle.life) * this.config.透明度;
    const mix = particle.hueMix;
    const hueA = this.hexToRgba(this.config.颜色A, opacity);
    const hueB = this.hexToRgba(this.config.颜色B, opacity);
    const color = this.mixColor(hueA, hueB, mix);
    const size = particle.size * (0.7 + (1 - particle.age / particle.life) * 0.6);
    ctx.save();
    ctx.translate(particle.x, particle.y);
    ctx.rotate(particle.rotation);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.max(0, size * 0.8);
    drawShape(ctx, this.config.形状, particle.x, particle.y, size);
    ctx.restore();
  }

  private hexToRgba(hex: string, alpha: number) {
    const normalized = hex.replace('#', '');
    const value = normalized.length === 3
      ? normalized.split('').map((item) => item + item).join('')
      : normalized;
    const r = Number.parseInt(value.slice(0, 2), 16);
    const g = Number.parseInt(value.slice(2, 4), 16);
    const b = Number.parseInt(value.slice(4, 6), 16);
    return { r, g, b, a: alpha };
  }

  private mixColor(
    start: { r: number; g: number; b: number; a: number },
    end: { r: number; g: number; b: number; a: number },
    ratio: number,
  ) {
    const r = Math.round(start.r + (end.r - start.r) * ratio);
    const g = Math.round(start.g + (end.g - start.g) * ratio);
    const b = Math.round(start.b + (end.b - start.b) * ratio);
    const a = start.a + (end.a - start.a) * ratio;
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
  }

  private clear() {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    const { width, height } = this.canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, width, height);
  }
}
