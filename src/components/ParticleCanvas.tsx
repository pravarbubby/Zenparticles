import React, { useEffect, useRef } from 'react';

import { audioEngine } from '../lib/audio';

export type ShapeType = 'circle' | 'square' | 'triangle' | 'infinity' | 'text' | 'image';
export type CursorType = 'repel' | 'attract' | 'vortex' | 'box';

export interface ParticleCanvasProps {
  shape: ShapeType;
  cursorType: CursorType;
  customText?: string;
  imageUrl?: string;
  particleCount: number;
  cursorRadius: number;
  repelStrength: number;
  returnSpeed: number;
  friction: number;
  wobbleAmount: number;
  particleSize: number;
  trailFade: number;
  blendMode: string;
  globalScale: number;
  baseColors: string[];
  interactColors: string[];
  bgColor: string;
  bgType: string;
}

const hexToRgbVals = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 255, g: 255, b: 255 };
};

const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 255, g: 255, b: 255 };
};

const hexToRgba = (hex: string, alpha: number) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return `rgba(0,0,0,${alpha})`;
  return `rgba(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}, ${alpha})`;
};

const getGradientColor = (colors: string[], t: number) => {
  if (!colors || colors.length === 0) return { r: 255, g: 255, b: 255 };
  if (colors.length === 1) return hexToRgb(colors[0]);
  const scaledT = Math.max(0, Math.min(1, t)) * (colors.length - 1);
  const index = Math.min(Math.floor(scaledT), colors.length - 2);
  const fraction = scaledT - index;
  const c1 = hexToRgb(colors[index]);
  const c2 = hexToRgb(colors[index + 1]);
  return {
    r: Math.round(c1.r + (c2.r - c1.r) * fraction),
    g: Math.round(c1.g + (c2.g - c1.g) * fraction),
    b: Math.round(c1.b + (c2.b - c1.b) * fraction)
  };
};

class Particle {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  sizeOffset: number;
  densityOffset: number;
  angle: number;
  easeOffset: number;
  frictionOffset: number;
  interactAmount: number;
  baseRgb: { r: number, g: number, b: number };
  interactRgb: { r: number, g: number, b: number };

  constructor(x: number, y: number, canvasWidth: number, canvasHeight: number) {
    this.x = Math.random() * (canvasWidth || 500);
    this.y = Math.random() * (canvasHeight || 500);
    this.baseX = x;
    this.baseY = y;
    this.vx = (Math.random() - 0.5) * 10;
    this.vy = (Math.random() - 0.5) * 10;
    this.sizeOffset = Math.random() * 1.5;
    this.densityOffset = Math.random() * 20;
    this.angle = Math.random() * 360;
    this.easeOffset = Math.random() * 0.5;
    this.frictionOffset = Math.random() * 0.05;
    this.interactAmount = 0;
    this.baseRgb = { r: 255, g: 255, b: 255 };
    this.interactRgb = { r: 255, g: 255, b: 255 };
  }

  updateColor(width: number, height: number, baseColors: string[], interactColors: string[]) {
    // Map t from the center 60% of the screen width for a better gradient spread
    let t = (this.baseX - width * 0.2) / (width * 0.6);
    t = Math.max(0, Math.min(1, t));
    
    this.baseRgb = getGradientColor(baseColors, t);
    this.interactRgb = getGradientColor(interactColors, t);
  }

  update(mouse: { x: number; y: number; radius: number; isActive: boolean; burst: boolean }, config: any, ctx: CanvasRenderingContext2D, ripples: any[]) {
    this.angle += 0.02;
    const hoverX = Math.cos(this.angle) * config.wobbleAmount;
    const hoverY = Math.sin(this.angle) * config.wobbleAmount;

    let dx = mouse.x - this.x;
    let dy = mouse.y - this.y;
    let distance = Math.sqrt(dx * dx + dy * dy) || 0.01;
    let interacted = false;

    let hitByRipple = false;
    if (ripples && ripples.length > 0) {
      for (let i = 0; i < ripples.length; i++) {
        let rx = ripples[i].x - this.x;
        let ry = ripples[i].y - this.y;
        let rDist = Math.sqrt(rx * rx + ry * ry) || 0.01;
        if (Math.abs(rDist - ripples[i].radius) < 60) {
          hitByRipple = true;
          let force = (60 - Math.abs(rDist - ripples[i].radius)) / 60;
          this.vx += (rx / rDist) * force * -0.5;
          this.vy += (ry / rDist) * force * -0.5;
        }
      }
    }

    if (mouse.isActive) {
      if (mouse.burst && distance < config.cursorRadius * 3) {
        let force = (config.cursorRadius * 3 - distance) / (config.cursorRadius * 3);
        let burstDirectionX = dx / distance;
        let burstDirectionY = dy / distance;
        this.vx -= burstDirectionX * force * 100;
        this.vy -= burstDirectionY * force * 100;
        interacted = true;
      } else if (config.cursorType === 'box') {
        let absDx = Math.abs(dx);
        let absDy = Math.abs(dy);
        if (absDx < config.cursorRadius && absDy < config.cursorRadius) {
          interacted = true;
          let forceX = ((config.cursorRadius - absDx) / config.cursorRadius) * (dx > 0 ? -1 : 1);
          let forceY = ((config.cursorRadius - absDy) / config.cursorRadius) * (dy > 0 ? -1 : 1);
          let density = config.repelStrength + this.densityOffset * (config.repelStrength / 10);
          
          if (absDx > absDy) {
            this.vx += forceX * density;
          } else {
            this.vy += forceY * density;
          }
        }
      } else {
        if (distance < config.cursorRadius) {
          interacted = true;
          let forceDirectionX = dx / distance;
          let forceDirectionY = dy / distance;
          let force = (config.cursorRadius - distance) / config.cursorRadius;
          let density = config.repelStrength + this.densityOffset * (config.repelStrength / 10);
          
          if (config.cursorType === 'attract') {
            this.vx += forceDirectionX * force * density * 0.5;
            this.vy += forceDirectionY * force * density * 0.5;
          } else if (config.cursorType === 'vortex') {
            let tangentX = -forceDirectionY;
            let tangentY = forceDirectionX;
            this.vx += tangentX * force * density * 1.5 + (forceDirectionX * force * density * 0.1);
            this.vy += tangentY * force * density * 1.5 + (forceDirectionY * force * density * 0.1);
          } else {
            // repel
            this.vx -= forceDirectionX * force * density;
            this.vy -= forceDirectionY * force * density;
          }
        }
      }
    }

    if (!interacted && !hitByRipple) {
      let dxBase = (this.baseX + hoverX) - this.x;
      let dyBase = (this.baseY + hoverY) - this.y;
      let ease = config.returnSpeed + this.easeOffset * config.returnSpeed;
      this.vx += dxBase * ease;
      this.vy += dyBase * ease;
    }

    let friction = config.friction - this.frictionOffset * (1 - config.friction);
    this.vx *= friction;
    this.vy *= friction;
    this.x += this.vx;
    this.y += this.vy;

    if (interacted || hitByRipple) {
      this.interactAmount = Math.min(1, this.interactAmount + 0.15);
    } else {
      this.interactAmount = Math.max(0, this.interactAmount - 0.02);
    }

    const r = Math.round(this.baseRgb.r + (this.interactRgb.r - this.baseRgb.r) * this.interactAmount);
    const g = Math.round(this.baseRgb.g + (this.interactRgb.g - this.baseRgb.g) * this.interactAmount);
    const b = Math.round(this.baseRgb.b + (this.interactRgb.b - this.baseRgb.b) * this.interactAmount);

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, config.particleSize + this.sizeOffset, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
}

const getTextCoords = (text: string, width: number, height: number, scale: number) => {
  if (!text) return [];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'white';
  const fontSize = Math.min(width * 0.2, 250) * scale;
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2);

  const data = ctx.getImageData(0, 0, width, height).data;
  const coords = [];
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const index = (y * width + x) * 4;
      if (data[index] > 128) {
        coords.push({ x, y });
      }
    }
  }
  return coords;
};

const getShapeCoords = (shapeType: ShapeType, cx: number, cy: number, textCoords?: {x: number, y: number}[], imageCoords?: {x: number, y: number}[], scale: number = 1) => {
  if (shapeType === 'text' && textCoords && textCoords.length > 0) {
    const base = textCoords[Math.floor(Math.random() * textCoords.length)];
    return {
      x: base.x + (Math.random() - 0.5) * 4,
      y: base.y + (Math.random() - 0.5) * 4
    };
  } else if (shapeType === 'image' && imageCoords && imageCoords.length > 0) {
    const base = imageCoords[Math.floor(Math.random() * imageCoords.length)];
    return {
      x: cx + base.x * scale + (Math.random() - 0.5) * 4,
      y: cy + base.y * scale + (Math.random() - 0.5) * 4
    };
  } else if (shapeType === 'circle') {
    const radius = Math.min(cx, cy) * 0.6 * scale;
    const r = radius * Math.sqrt(Math.random());
    const theta = Math.random() * 2 * Math.PI;
    return { x: cx + r * Math.cos(theta), y: cy + r * Math.sin(theta) };
  } else if (shapeType === 'square') {
    const size = Math.min(cx, cy) * 1.1 * scale;
    return {
      x: cx - size / 2 + Math.random() * size,
      y: cy - size / 2 + Math.random() * size,
    };
  } else if (shapeType === 'triangle') {
    const size = Math.min(cx, cy) * 1.3 * scale;
    const h = (size * Math.sqrt(3)) / 2;
    const p1 = { x: cx, y: cy - h / 2 + 40 };
    const p2 = { x: cx - size / 2, y: cy + h / 2 + 40 };
    const p3 = { x: cx + size / 2, y: cy + h / 2 + 40 };
    let r1 = Math.random();
    let r2 = Math.random();
    if (r1 + r2 > 1) {
      r1 = 1 - r1;
      r2 = 1 - r2;
    }
    return {
      x: p1.x + r1 * (p2.x - p1.x) + r2 * (p3.x - p1.x),
      y: p1.y + r1 * (p2.y - p1.y) + r2 * (p3.y - p1.y),
    };
  } else if (shapeType === 'infinity') {
    const t = Math.random() * Math.PI * 2;
    const s = Math.min(cx, cy) * 0.7 * scale;
    const spread = 30;
    const baseX = cx + (s * Math.cos(t)) / (1 + Math.sin(t) * Math.sin(t));
    const baseY = cy + (s * Math.sin(t) * Math.cos(t)) / (1 + Math.sin(t) * Math.sin(t));
    return {
      x: baseX + (Math.random() - 0.5) * spread,
      y: baseY + (Math.random() - 0.5) * spread,
    };
  }
  return { x: cx, y: cy };
};

export default function ParticleCanvas(props: ParticleCanvasProps) {
  const {
    shape,
    cursorType,
    customText,
    imageUrl,
    particleCount,
    cursorRadius,
    repelStrength,
    returnSpeed,
    friction,
    wobbleAmount,
    particleSize,
    trailFade,
    blendMode,
    globalScale,
    baseColors,
    interactColors,
    bgColor,
    bgType,
  } = props;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationFrameRef = useRef<number>(0);
  const mouseRef = useRef({ x: -1000, y: -1000, prevX: -1000, prevY: -1000, radius: cursorRadius, isActive: false, burst: false });
  const sparksRef = useRef<{x: number, y: number, vx: number, vy: number, life: number}[]>([]);
  const ripplesRef = useRef<{x: number, y: number, radius: number, alpha: number, color: {r: number, g: number, b: number}}[]>([]);
  const [imageCoords, setImageCoords] = React.useState<{x: number, y: number}[]>([]);

  useEffect(() => {
    if (shape === 'image' && imageUrl) {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        
        const maxSize = 600;
        let width = img.width;
        let height = img.height;
        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height);
          width = Math.floor(width * ratio);
          height = Math.floor(height * ratio);
        }
        
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);
        
        const data = ctx.getImageData(0, 0, width, height).data;
        const coords = [];
        const step = 2; // Higher resolution sampling
        
        for (let y = step; y < height - step; y += step) {
          for (let x = step; x < width - step; x += step) {
            const idx = (y * width + x) * 4;
            const alpha = data[idx + 3];
            
            if (alpha < 20) continue;

            const getLuma = (px: number, py: number) => {
              const i = (py * width + px) * 4;
              if (data[i+3] < 20) return 0;
              return data[i] * 0.299 + data[i+1] * 0.587 + data[i+2] * 0.114;
            };

            const luma = getLuma(x, y);
            const lumaRight = getLuma(x + step, y);
            const lumaBottom = getLuma(x, y + step);

            const contrast = Math.max(Math.abs(luma - lumaRight), Math.abs(luma - lumaBottom));

            let probability = 0;
            if (contrast > 20) {
               probability = 0.8; // Strong edge
            } else if (contrast > 10) {
               probability = 0.4; // Weak edge
            } else {
               probability = (luma / 255) * 0.15; // Fill based on brightness
            }

            if (Math.random() < probability) {
               coords.push({ x: x - width / 2, y: y - height / 2 });
            }
          }
        }
        setImageCoords(coords);
      };
      img.src = imageUrl;
    }
  }, [shape, imageUrl]);

  const configRef = useRef({
    cursorType,
    cursorRadius,
    repelStrength,
    returnSpeed,
    friction,
    wobbleAmount,
    particleSize,
    trailFade,
    blendMode,
    bgColor,
    bgType,
  });

  useEffect(() => {
    configRef.current = {
      cursorType,
      cursorRadius,
      repelStrength,
      returnSpeed,
      friction,
      wobbleAmount,
      particleSize,
      trailFade,
      blendMode,
      bgColor,
      bgType,
    };
    mouseRef.current.radius = cursorRadius;
  }, [cursorType, cursorRadius, repelStrength, returnSpeed, friction, wobbleAmount, particleSize, trailFade, blendMode, bgColor, bgType]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    particlesRef.current.forEach((p) => {
      p.updateColor(canvas.width, canvas.height, baseColors, interactColors);
    });
  }, [baseColors, interactColors]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const safeParticleCount = Number(particleCount) || 3000;

    const updateParticles = (width: number, height: number) => {
      if (width === 0 || height === 0) return;
      const cx = width / 2;
      const cy = height / 2;

      let textCoords: {x: number, y: number}[] = [];
      if (shape === 'text') {
        textCoords = getTextCoords(customText || 'HELLO', width, height, globalScale);
      }

      if (particlesRef.current.length !== safeParticleCount) {
        const newParticles: Particle[] = [];
        for (let i = 0; i < safeParticleCount; i++) {
          const coords = getShapeCoords(shape, cx, cy, textCoords, imageCoords, globalScale);
          const p = new Particle(coords.x, coords.y, width, height);
          p.updateColor(width, height, baseColors, interactColors);
          newParticles.push(p);
        }
        particlesRef.current = newParticles;
      } else {
        particlesRef.current.forEach((p) => {
          const coords = getShapeCoords(shape, cx, cy, textCoords, imageCoords, globalScale);
          p.baseX = coords.x;
          p.baseY = coords.y;
          p.updateColor(width, height, baseColors, interactColors);
        });
      }
    };

    updateParticles(canvas.width, canvas.height);

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      updateParticles(canvas.width, canvas.height);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [shape, customText, particleCount, globalScale, imageCoords]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animate = () => {
      const config = configRef.current;

      ctx.globalCompositeOperation = 'source-over';
      
      if (config.bgType === 'solid') {
        ctx.fillStyle = hexToRgba(config.bgColor, config.trailFade);
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (config.bgType === 'waves') {
        ctx.fillStyle = hexToRgba(config.bgColor, config.trailFade);
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const time = Date.now() * 0.001;
        ctx.globalCompositeOperation = 'screen';
        ctx.beginPath();
        ctx.moveTo(0, canvas.height * 0.4 + Math.sin(time) * 100);
        ctx.bezierCurveTo(
          canvas.width * 0.3, canvas.height * 0.6 + Math.cos(time * 0.8) * 150,
          canvas.width * 0.7, canvas.height * 0.4 + Math.sin(time * 1.2) * 150,
          canvas.width, canvas.height * 0.6 + Math.cos(time * 0.9) * 100
        );
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.02 * config.trailFade})`;
        ctx.lineWidth = canvas.height * 0.4;
        ctx.stroke();
      } else if (config.bgType === 'galaxy') {
        const time = Date.now() * 0.0002;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const r = Math.max(cx, cy);
        
        const baseColor = hexToRgbVals(config.bgColor);
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, `rgba(${Math.min(255, baseColor.r + 20)}, ${Math.min(255, baseColor.g + 10)}, ${Math.min(255, baseColor.b + 40)}, ${config.trailFade})`);
        grad.addColorStop(1, `rgba(${baseColor.r}, ${baseColor.g}, ${baseColor.b}, ${config.trailFade})`);
        
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time);
        ctx.globalCompositeOperation = 'screen';
        const blobGrad = ctx.createRadialGradient(r*0.2, 0, 0, r*0.2, 0, r*0.8);
        blobGrad.addColorStop(0, `rgba(100, 150, 255, ${0.03 * config.trailFade})`);
        blobGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = blobGrad;
        ctx.fillRect(-r, -r, r*2, r*2);
        ctx.restore();
      }

      ctx.globalCompositeOperation = config.blendMode as GlobalCompositeOperation;
      particlesRef.current.forEach((p) => p.update(mouseRef.current, config, ctx, ripplesRef.current));
      
      // Draw ripples
      ctx.globalCompositeOperation = 'screen';
      ripplesRef.current.forEach((ripple, index) => {
        ripple.radius += 15;
        ripple.alpha -= 0.015;

        const grad = ctx.createRadialGradient(ripple.x, ripple.y, Math.max(0, ripple.radius - 40), ripple.x, ripple.y, ripple.radius + 40);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, `rgba(${ripple.color.r}, ${ripple.color.g}, ${ripple.color.b}, ${Math.max(0, ripple.alpha * 0.15)})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, ripple.radius + 40, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        if (ripple.alpha <= 0) {
          ripplesRef.current.splice(index, 1);
        }
      });

      // Draw sparks
      ctx.globalCompositeOperation = 'lighter';
      sparksRef.current.forEach((spark, index) => {
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.life -= 0.02;
        spark.vx *= 0.95; // friction
        spark.vy *= 0.95;

        ctx.beginPath();
        ctx.arc(spark.x, spark.y, 2 + spark.life * 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0, spark.life)})`;
        ctx.fill();

        if (spark.life <= 0) {
          sparksRef.current.splice(index, 1);
        }
      });

      // Draw cursor trail
      if (mouseRef.current.isActive && mouseRef.current.prevX !== -1000) {
        let t = mouseRef.current.x / canvas.width;
        t = Math.max(0, Math.min(1, t));
        const color = getGradientColor(config.interactColors, t);
        
        ctx.globalCompositeOperation = 'screen';
        ctx.beginPath();
        ctx.moveTo(mouseRef.current.prevX, mouseRef.current.prevY);
        ctx.lineTo(mouseRef.current.x, mouseRef.current.y);
        ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, 0.8)`;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      
      mouseRef.current.prevX = mouseRef.current.x;
      mouseRef.current.prevY = mouseRef.current.y;

      if (mouseRef.current.burst) {
        mouseRef.current.burst = false;
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, [shape, particleCount, customText, globalScale]);

  const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    // Calculate speed for hover sound
    const dx = clientX - mouseRef.current.x;
    const dy = clientY - mouseRef.current.y;
    const speed = Math.sqrt(dx * dx + dy * dy);
    if (speed > 10) {
      audioEngine.playHoverSpark();
    }

    mouseRef.current.x = clientX;
    mouseRef.current.y = clientY;
    mouseRef.current.isActive = true;
  };

  const handleMouseLeave = () => {
    mouseRef.current.isActive = false;
    mouseRef.current.x = -1000;
    mouseRef.current.y = -1000;
    mouseRef.current.prevX = -1000;
    mouseRef.current.prevY = -1000;
  };

  const handleMouseDown = () => {
    mouseRef.current.burst = true;
    
    const canvas = canvasRef.current;
    let color = { r: 255, g: 255, b: 255 };
    if (canvas) {
      let t = (mouseRef.current.x - canvas.width * 0.2) / (canvas.width * 0.6);
      t = Math.max(0, Math.min(1, t));
      color = getGradientColor(configRef.current.interactColors, t);
    }

    // Spawn ripple
    ripplesRef.current.push({
      x: mouseRef.current.x,
      y: mouseRef.current.y,
      radius: 0,
      alpha: 1,
      color
    });
    
    // Spawn sparks
    for (let i = 0; i < 15; i++) {
      sparksRef.current.push({
        x: mouseRef.current.x,
        y: mouseRef.current.y,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30,
        life: 1
      });
    }

    audioEngine.playBurst();
  };

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full bg-black touch-none"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      onTouchMove={handleMouseMove}
      onTouchStart={(e) => { handleMouseMove(e); handleMouseDown(); }}
      onTouchEnd={handleMouseLeave}
      onTouchCancel={handleMouseLeave}
    />
  );
}
