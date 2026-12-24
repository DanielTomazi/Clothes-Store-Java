import { afterNextRender, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core';

const COLS = 48;
const ROWS = 40;
const STRIDE = 8; // x y z | normal xyz | u v

const VERTEX = `
attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
varying vec3 n; varying vec2 t;
void main() { n = normal; t = uv; gl_Position = vec4(position.xy, -position.z * 0.5, 1.0); }`;

const FRAGMENT = `
precision highp float;
varying vec3 n; varying vec2 t;
void main() {
  vec3 normal = normalize(n);
  if (normal.z < 0.0) normal = -normal;
  vec3 light = normalize(vec3(-0.55, 0.5, 0.75));
  float diffuse = dot(normal, light) * 0.5 + 0.5;
  float sheen = pow(1.0 - normal.z, 2.0) * 0.35;
  float shine = pow(max(dot(reflect(-light, normal), vec3(0.0, 0.0, 1.0)), 0.0), 18.0) * 0.22;
  vec3 deep = vec3(0.13, 0.08, 0.42);
  vec3 violet = vec3(0.44, 0.33, 0.96);
  vec3 color = mix(deep, violet, smoothstep(0.25, 1.0, diffuse));
  // Listra da ourela, com a trama do tecido por cima.
  float stripe = smoothstep(0.004, 0.002, abs(t.x - 0.88)) + smoothstep(0.004, 0.002, abs(t.x - 0.90));
  color = mix(color, vec3(0.97, 0.78, 0.11) * (0.45 + diffuse * 0.6), stripe);
  float weave = sin(t.x * 1500.0) * sin(t.y * 1500.0) * 0.018;
  gl_FragColor = vec4(color + sheen * violet + shine + weave, 1.0);
}`;

/**
 * Tecido pendurado, simulado com integração de Verlet e desenhado em WebGL.
 * Reage ao vento e ao ponteiro. Com movimento reduzido, mostra só um quadro parado.
 */
@Component({
  selector: 'app-cloth',
  template: `<canvas #canvas aria-hidden="true"></canvas>`,
  styles: `
    :host {
      display: block;
      background: linear-gradient(120deg, #3a2a9e, #5b45e0);
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class Cloth {
  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => destroyRef.onDestroy(this.start(this.canvas().nativeElement)));
  }

  private start(canvas: HTMLCanvasElement): () => void {
    const gl = canvas.getContext('webgl', { antialias: true });
    if (!gl) return () => {};

    const count = COLS * ROWS;
    const now = new Float32Array(count * 3);
    const before = new Float32Array(count * 3);
    const mesh = new Float32Array(count * STRIDE);
    // Mais larga que a tela: a sobra forma as pregas.
    const restX = 2.9 / (COLS - 1);
    const restY = 2.5 / (ROWS - 1);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const u = c / (COLS - 1);
        now[i * 3] = -1.15 + u * 2.3;
        now[i * 3 + 1] = 1.12 - r * restY;
        now[i * 3 + 2] = Math.sin(u * Math.PI * 9) * 0.09;
        mesh[i * STRIDE + 6] = u;
        mesh[i * STRIDE + 7] = r / (ROWS - 1);
      }
    }
    before.set(now);

    const pointer = { x: 9, y: 9, vx: 0, vy: 0 };
    const move = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = 1 - ((event.clientY - box.top) / box.height) * 2;
      if (pointer.x < 9) {
        pointer.vx = Math.max(-0.12, Math.min(0.12, x - pointer.x));
        pointer.vy = Math.max(-0.12, Math.min(0.12, y - pointer.y));
      }
      pointer.x = x;
      pointer.y = y;
    };
    window.addEventListener('pointermove', move, { passive: true });

    const tie = (a: number, b: number, rest: number) => {
      const ia = a * 3;
      const ib = b * 3;
      const dx = now[ib] - now[ia];
      const dy = now[ib + 1] - now[ia + 1];
      const dz = now[ib + 2] - now[ia + 2];
      const length = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const pull = (length - rest) / length;
      const aFixed = a < COLS;
      const bFixed = b < COLS;
      const wa = aFixed ? 0 : bFixed ? 1 : 0.5;
      const wb = bFixed ? 0 : aFixed ? 1 : 0.5;
      now[ia] += dx * pull * wa;
      now[ia + 1] += dy * pull * wa;
      now[ia + 2] += dz * pull * wa;
      now[ib] -= dx * pull * wb;
      now[ib + 1] -= dy * pull * wb;
      now[ib + 2] -= dz * pull * wb;
    };

    const simulate = (time: number) => {
      for (let i = COLS; i < count; i++) {
        const k = i * 3;
        const x = now[k];
        const y = now[k + 1];
        const z = now[k + 2];
        const gust = Math.sin(time * 0.7 + x * 1.8) * Math.cos(time * 0.43 + y * 1.4);
        let fx = gust * 0.00012;
        let fz = Math.sin(time * 0.9 + x * 2.6 + y) * 0.00028;
        let fy = -0.0011;
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const near = Math.exp(-(dx * dx + dy * dy) * 14);
        if (near > 0.01) {
          fx += pointer.vx * near * 0.1;
          fy += pointer.vy * near * 0.1;
          fz -= near * 0.0035;
        }
        now[k] += (x - before[k]) * 0.975 + fx;
        now[k + 1] += (y - before[k + 1]) * 0.975 + fy;
        now[k + 2] += (z - before[k + 2]) * 0.975 + fz;
        before[k] = x;
        before[k + 1] = y;
        before[k + 2] = z;
      }
      pointer.vx *= 0.85;
      pointer.vy *= 0.85;
      for (let pass = 0; pass < 5; pass++) {
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const i = r * COLS + c;
            if (c < COLS - 1) tie(i, i + 1, restX);
            if (r < ROWS - 1) tie(i, i + COLS, restY);
          }
        }
      }
    };

    const buildMesh = () => {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const i = r * COLS + c;
          const left = (c > 0 ? i - 1 : i) * 3;
          const right = (c < COLS - 1 ? i + 1 : i) * 3;
          const up = (r > 0 ? i - COLS : i) * 3;
          const down = (r < ROWS - 1 ? i + COLS : i) * 3;
          const ax = now[right] - now[left];
          const ay = now[right + 1] - now[left + 1];
          const az = now[right + 2] - now[left + 2];
          const bx = now[up] - now[down];
          const by = now[up + 1] - now[down + 1];
          const bz = now[up + 2] - now[down + 2];
          const m = i * STRIDE;
          mesh[m] = now[i * 3];
          mesh[m + 1] = now[i * 3 + 1];
          mesh[m + 2] = now[i * 3 + 2];
          mesh[m + 3] = ay * bz - az * by;
          mesh[m + 4] = az * bx - ax * bz;
          mesh[m + 5] = ax * by - ay * bx;
        }
      }
    };

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);

    const triangles: number[] = [];
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const i = r * COLS + c;
        triangles.push(i, i + COLS, i + 1, i + 1, i + COLS, i + COLS + 1);
      }
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.byteLength, gl.DYNAMIC_DRAW);
    for (const [name, size, offset] of [['position', 3, 0], ['normal', 3, 3], ['uv', 2, 6]] as const) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
    }

    const draw = () => {
      const scale = Math.min(devicePixelRatio, 2);
      const width = Math.round(canvas.clientWidth * scale);
      const height = Math.round(canvas.clientHeight * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      buildMesh();
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh);
      gl.clearColor(0.08, 0.05, 0.24, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    };

    for (let i = 0; i < 160; i++) simulate(i / 60);
    draw();

    let frame = 0;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let last = performance.now();
      let debt = 0;
      const loop = (time: number) => {
        // Passo fixo de 60 Hz, para o tecido cair igual em telas de 60 e 144 Hz.
        debt = Math.min(debt + time - last, 50);
        last = time;
        while (debt >= 1000 / 60) {
          simulate(time / 1000);
          debt -= 1000 / 60;
        }
        draw();
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }
}
