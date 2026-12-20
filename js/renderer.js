import {
  createMat4,
  perspectiveMat4,
  lookAtMat4,
  multiplyMat4,
  projectPoint,
  clamp,
} from "./math3d.js";

// Procedural low-poly geometry builder (non-indexed triangles with flat face normals & RGB color + emissive/spec flag)
export class MeshBuilder {
  constructor() {
    // Each vertex: pos(3), normal(3), color(3), mat(1: <0 emissive, >0 shininess) -> 10 floats
    this.data = [];
  }

  addTriangle(a, b, c, color, mat = 0.0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    const r = color[0], g = color[1], bl = color[2];
    this.data.push(
      a[0], a[1], a[2], nx, ny, nz, r, g, bl, mat,
      b[0], b[1], b[2], nx, ny, nz, r, g, bl, mat,
      c[0], c[1], c[2], nx, ny, nz, r, g, bl, mat
    );
  }

  addQuad(a, b, c, d, color, mat = 0.0) {
    this.addTriangle(a, b, c, color, mat);
    this.addTriangle(a, c, d, color, mat);
  }

  addBox(cx, cy, cz, w, h, d, color, mat = 0.0, rotY = 0, rotX = 0, rotZ = 0) {
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    const corners = [
      [-hw, -hh, -hd],
      [hw, -hh, -hd],
      [hw, hh, -hd],
      [-hw, hh, -hd],
      [-hw, -hh, hd],
      [hw, -hh, hd],
      [hw, hh, hd],
      [-hw, hh, hd],
    ];

    const sx = Math.sin(rotX), cxr = Math.cos(rotX);
    const sy = Math.sin(rotY), cyr = Math.cos(rotY);
    const sz = Math.sin(rotZ), czr = Math.cos(rotZ);

    const pts = corners.map(([x, y, z]) => {
      let x1 = x * czr - y * sz;
      let y1 = x * sz + y * czr;
      let z1 = z;

      let y2 = y1 * cxr - z1 * sx;
      let z2 = y1 * sx + z1 * cxr;
      let x2 = x1;

      let x3 = x2 * cyr + z2 * sy;
      let z3 = -x2 * sy + z2 * cyr;
      let y3 = y2;

      return [cx + x3, cy + y3, cz + z3];
    });

    this.addQuad(pts[4], pts[5], pts[6], pts[7], color, mat);
    this.addQuad(pts[1], pts[0], pts[3], pts[2], color, mat);
    this.addQuad(pts[5], pts[1], pts[2], pts[6], color, mat);
    this.addQuad(pts[0], pts[4], pts[7], pts[3], color, mat);
    this.addQuad(pts[7], pts[6], pts[2], pts[3], color, mat);
    this.addQuad(pts[0], pts[1], pts[5], pts[4], color, mat);
  }

  addCylinder(cx, cy, cz, rBottom, rTop, height, segments, color, mat = 0.0, axis = "y") {
    const hh = height * 0.5;
    const ring = (r, yOff) => {
      const arr = [];
      for (let i = 0; i < segments; i++) {
        const ang = (i / segments) * Math.PI * 2;
        const ca = Math.cos(ang) * r;
        const sa = Math.sin(ang) * r;
        if (axis === "y") arr.push([cx + ca, cy + yOff, cz - sa]);
        else if (axis === "x") arr.push([cx + yOff, cy + ca, cz + sa]);
        else arr.push([cx + ca, cy + sa, cz + yOff]);
      }
      return arr;
    };

    const bot = ring(rBottom, -hh);
    const top = ring(rTop, hh);
    const botCenter = axis === "y" ? [cx, cy - hh, cz] : axis === "x" ? [cx - hh, cy, cz] : [cx, cy, cz - hh];
    const topCenter = axis === "y" ? [cx, cy + hh, cz] : axis === "x" ? [cx + hh, cy, cz] : [cx, cy, cz + hh];

    for (let i = 0; i < segments; i++) {
      const ni = (i + 1) % segments;
      this.addQuad(bot[i], bot[ni], top[ni], top[i], color, mat);
      if (rTop > 0.001) this.addTriangle(topCenter, top[i], top[ni], color, mat);
      if (rBottom > 0.001) this.addTriangle(botCenter, bot[ni], bot[i], color, mat);
    }
  }

  addCone(cx, cy, cz, radius, height, segments, color, mat = 0.0) {
    this.addCylinder(cx, cy, cz, radius, 0.0001, height, segments, color, mat, "y");
  }

  addSphere(cx, cy, cz, radius, latSegs, lonSegs, color, mat = 0.0) {
    const grid = [];
    for (let lat = 0; lat <= latSegs; lat++) {
      const theta = (lat / latSegs) * Math.PI;
      const st = Math.sin(theta), ct = Math.cos(theta);
      const row = [];
      for (let lon = 0; lon <= lonSegs; lon++) {
        const phi = (lon / lonSegs) * Math.PI * 2;
        row.push([
          cx + radius * st * Math.cos(phi),
          cy + radius * ct,
          cz - radius * st * Math.sin(phi),
        ]);
      }
      grid.push(row);
    }
    for (let lat = 0; lat < latSegs; lat++) {
      for (let lon = 0; lon < lonSegs; lon++) {
        const a = grid[lat][lon];
        const b = grid[lat + 1][lon];
        const c = grid[lat + 1][lon + 1];
        const d = grid[lat][lon + 1];
        if (lat !== 0) this.addTriangle(a, b, d, color, mat);
        if (lat !== latSegs - 1) this.addTriangle(b, c, d, color, mat);
      }
    }
  }

  toFloat32Array() {
    return new Float32Array(this.data);
  }
}

const VERT_SRC = `
  attribute vec3 aPos;
  attribute vec3 aNormal;
  attribute vec3 aColor;
  attribute float aMat;

  uniform mat4 uViewProj;
  uniform mat4 uModel;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying float vMat;

  void main() {
    vec4 worldPos = uModel * vec4(aPos, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(mat3(uModel) * aNormal);
    vColor = aColor;
    vMat = aMat;
    gl_Position = uViewProj * worldPos;
  }
`;

const FRAG_SRC = `
  precision mediump float;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying float vMat;

  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uGroundColor;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform vec3 uTint;
  uniform float uFlash;
  uniform vec3 uHeadlightPos;
  uniform float uHeadlightPower;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 baseCol = vColor * uTint;

    vec3 lit;
    if (vMat < -0.5) {
      lit = baseCol * 1.35;
    } else {
      float ndotl = max(dot(n, normalize(uSunDir)), 0.0);
      float toon = mix(ndotl, smoothstep(0.08, 0.14, ndotl) * 0.55 + smoothstep(0.55, 0.62, ndotl) * 0.45, 0.42);
      float hemi = n.y * 0.5 + 0.5;
      vec3 ambient = mix(uGroundColor, uSkyColor, hemi);

      vec3 viewDir = normalize(uCamPos - vWorldPos);
      vec3 halfDir = normalize(normalize(uSunDir) + viewDir);
      float specPow = mix(16.0, 48.0, clamp(vMat, 0.0, 1.0));
      float spec = pow(max(dot(n, halfDir), 0.0), specPow) * clamp(vMat, 0.0, 1.0) * 0.65;

      vec3 toFrag = vWorldPos - uHeadlightPos;
      float ahead = -toFrag.z;
      float lat = abs(toFrag.x);
      float cone = smoothstep(0.0, 2.5, ahead) * (1.0 - smoothstep(10.0, 34.0, ahead)) * (1.0 - smoothstep(2.0, 6.5 + ahead * 0.25, lat));
      vec3 headGlow = vec3(1.0, 0.94, 0.72) * cone * uHeadlightPower * 0.42;

      lit = baseCol * (ambient * 0.72 + uSunColor * toon * 0.85 + headGlow) + vec3(spec);
    }

    lit = mix(lit, vec3(1.0, 0.95, 0.85), uFlash);

    float dist = length(vWorldPos - uCamPos);
    float fogFactor = clamp((dist - uFogNear) / max(1.0, (uFogFar - uFogNear)), 0.0, 1.0);
    fogFactor = fogFactor * fogFactor;
    vec3 finalCol = mix(lit, uFogColor, fogFactor);

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

function rgbStr(r, g, b) {
  const ri = clamp(Math.round(r * 255), 0, 255);
  const gi = clamp(Math.round(g * 255), 0, 255);
  const bi = clamp(Math.round(b * 255), 0, 255);
  return `rgb(${ri},${gi},${bi})`;
}

export class Renderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.projMat = createMat4();
    this.viewMat = createMat4();
    this.viewProjMat = createMat4();
    this.identityMat = createMat4();
    this.width = 1;
    this.height = 1;

    // Try WebGL first, automatically fall back to crisp Canvas 2D 3D software rasterizer!
    const gl =
      canvas.getContext("webgl", { antialias: true, alpha: false }) ||
      canvas.getContext("experimental-webgl", { antialias: true, alpha: false });

    if (gl) {
      this.mode = "webgl";
      this.gl = gl;
      this._initWebGL(gl);
    } else {
      this.mode = "canvas2d";
      this.ctx2d = canvas.getContext("2d", { alpha: false });
      this.roadTris = [];
      this.objTris = [];
      this._lighting = null;
      this._camEye = [0, 6, 10];
    }

    this.resize();
  }

  _initWebGL(gl) {
    this.program = this._createProgram(VERT_SRC, FRAG_SRC);
    gl.useProgram(this.program);

    this.attribs = {
      aPos: gl.getAttribLocation(this.program, "aPos"),
      aNormal: gl.getAttribLocation(this.program, "aNormal"),
      aColor: gl.getAttribLocation(this.program, "aColor"),
      aMat: gl.getAttribLocation(this.program, "aMat"),
    };

    this.uniforms = {
      uViewProj: gl.getUniformLocation(this.program, "uViewProj"),
      uModel: gl.getUniformLocation(this.program, "uModel"),
      uCamPos: gl.getUniformLocation(this.program, "uCamPos"),
      uSunDir: gl.getUniformLocation(this.program, "uSunDir"),
      uSunColor: gl.getUniformLocation(this.program, "uSunColor"),
      uSkyColor: gl.getUniformLocation(this.program, "uSkyColor"),
      uGroundColor: gl.getUniformLocation(this.program, "uGroundColor"),
      uFogColor: gl.getUniformLocation(this.program, "uFogColor"),
      uFogNear: gl.getUniformLocation(this.program, "uFogNear"),
      uFogFar: gl.getUniformLocation(this.program, "uFogFar"),
      uTint: gl.getUniformLocation(this.program, "uTint"),
      uFlash: gl.getUniformLocation(this.program, "uFlash"),
      uHeadlightPos: gl.getUniformLocation(this.program, "uHeadlightPos"),
      uHeadlightPower: gl.getUniformLocation(this.program, "uHeadlightPower"),
    };

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    this.dynamicBuffer = gl.createBuffer();
  }

  _compileShader(type, src) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const err = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("Shader compile error: " + err);
    }
    return shader;
  }

  _createProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error("Program link error: " + gl.getProgramInfoLog(prog));
    }
    return prog;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.mode === "webgl" ? 2 : 1.5);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.width = w;
    this.height = h;
    if (this.mode === "webgl") {
      this.gl.viewport(0, 0, w, h);
    }
  }

  createMesh(floatData) {
    if (this.mode === "webgl") {
      const gl = this.gl;
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, floatData, gl.STATIC_DRAW);
      return {
        buffer: buf,
        vertexCount: floatData.length / 10,
      };
    }
    return {
      data: floatData,
      vertexCount: floatData.length / 10,
    };
  }

  beginFrame(camera, lighting) {
    this.resize();
    const aspect = this.width / this.height;
    perspectiveMat4(this.projMat, camera.fovRad || (54 * Math.PI) / 180, aspect, 0.25, 190);
    lookAtMat4(this.viewMat, camera.eye, camera.target, camera.up || [0, 1, 0]);
    multiplyMat4(this.viewProjMat, this.projMat, this.viewMat);

    if (this.mode === "webgl") {
      const gl = this.gl;
      const fog = lighting.fogColor;
      gl.clearColor(fog[0], fog[1], fog[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(this.program);
      gl.uniformMatrix4fv(this.uniforms.uViewProj, false, this.viewProjMat);
      gl.uniform3fv(this.uniforms.uCamPos, camera.eye);
      gl.uniform3fv(this.uniforms.uSunDir, lighting.sunDir);
      gl.uniform3fv(this.uniforms.uSunColor, lighting.sunColor);
      gl.uniform3fv(this.uniforms.uSkyColor, lighting.skyColor);
      gl.uniform3fv(this.uniforms.uGroundColor, lighting.groundColor);
      gl.uniform3fv(this.uniforms.uFogColor, lighting.fogColor);
      gl.uniform1f(this.uniforms.uFogNear, lighting.fogNear);
      gl.uniform1f(this.uniforms.uFogFar, lighting.fogFar);
      gl.uniform3fv(this.uniforms.uHeadlightPos, lighting.headlightPos || [0, 1, 0]);
      gl.uniform1f(this.uniforms.uHeadlightPower, lighting.headlightPower || 0);
    } else {
      this._camEye = camera.eye;
      // Pre-normalize sun direction for software shading
      const sd = lighting.sunDir;
      const sl = Math.hypot(sd[0], sd[1], sd[2]) || 1;
      this._sunNorm = [sd[0] / sl, sd[1] / sl, sd[2] / sl];
      this._lighting = lighting;
      this.roadTris.length = 0;
      this.objTris.length = 0;

      // Sky-to-winter-fog horizon gradient
      const ctx = this.ctx2d;
      const grad = ctx.createLinearGradient(0, 0, 0, this.height);
      const sky = lighting.skyColor;
      const fog = lighting.fogColor;
      grad.addColorStop(0, rgbStr(sky[0] * 0.85, sky[1] * 0.9, sky[2]));
      grad.addColorStop(0.5, rgbStr(fog[0], fog[1], fog[2]));
      grad.addColorStop(1, rgbStr(fog[0] * 0.92, fog[1] * 0.94, fog[2] * 0.98));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  _bindAttributes() {
    const gl = this.gl;
    const stride = 10 * 4;
    gl.enableVertexAttribArray(this.attribs.aPos);
    gl.vertexAttribPointer(this.attribs.aPos, 3, gl.FLOAT, false, stride, 0);

    gl.enableVertexAttribArray(this.attribs.aNormal);
    gl.vertexAttribPointer(this.attribs.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);

    gl.enableVertexAttribArray(this.attribs.aColor);
    gl.vertexAttribPointer(this.attribs.aColor, 3, gl.FLOAT, false, stride, 6 * 4);

    gl.enableVertexAttribArray(this.attribs.aMat);
    gl.vertexAttribPointer(this.attribs.aMat, 1, gl.FLOAT, false, stride, 9 * 4);
  }

  drawMesh(mesh, modelMat, tint = [1, 1, 1], flash = 0) {
    if (this.mode === "webgl") {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      this._bindAttributes();
      gl.uniformMatrix4fv(this.uniforms.uModel, false, modelMat);
      gl.uniform3fv(this.uniforms.uTint, tint);
      gl.uniform1f(this.uniforms.uFlash, flash);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.vertexCount);
      return;
    }

    this._pushTriangles2D(mesh.data, mesh.vertexCount, modelMat, tint, flash, this.objTris, false);
  }

  drawDynamic(floatData, vertexCount, tint = [1, 1, 1]) {
    if (vertexCount <= 0) return;
    if (this.mode === "webgl") {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynamicBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, floatData.subarray(0, vertexCount * 10), gl.DYNAMIC_DRAW);
      this._bindAttributes();
      gl.uniformMatrix4fv(this.uniforms.uModel, false, this.identityMat);
      gl.uniform3fv(this.uniforms.uTint, tint);
      gl.uniform1f(this.uniforms.uFlash, 0);
      gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
      return;
    }

    this._pushTriangles2D(floatData, vertexCount, this.identityMat, tint, 0, this.roadTris, true);
  }

  _pushTriangles2D(data, vertexCount, m, tint, flash, targetList, isRoad) {
    const vp = this.viewProjMat;
    const W = this.width;
    const H = this.height;
    const halfW = W * 0.5;
    const halfH = H * 0.5;

    const L = this._lighting;
    const sun = this._sunNorm;
    const sunCol = L.sunColor;
    const skyCol = L.skyColor;
    const gndCol = L.groundColor;
    const fogCol = L.fogColor;
    const fogNear = L.fogNear;
    const fogRange = Math.max(1, L.fogFar - fogNear);
    const maxDist = L.fogFar + 28;
    const camX = this._camEye[0], camY = this._camEye[1], camZ = this._camEye[2];
    const hlPos = L.headlightPos || [0, 1, 0];
    const hlPow = L.headlightPower || 0;

    // Quick distance cull for non-road meshes using translation column
    if (!isRoad) {
      const ox = m[12] - camX;
      const oy = m[13] - camY;
      const oz = m[14] - camZ;
      if (ox * ox + oy * oy + oz * oz > maxDist * maxDist) return;
    }

    const m0 = m[0], m1 = m[1], m2 = m[2];
    const m4 = m[4], m5 = m[5], m6 = m[6];
    const m8 = m[8], m9 = m[9], m10 = m[10];
    const m12 = m[12], m13 = m[13], m14 = m[14];

    const vp0 = vp[0], vp1 = vp[1], vp3 = vp[3];
    const vp4 = vp[4], vp5 = vp[5], vp7 = vp[7];
    const vp8 = vp[8], vp9 = vp[9], vp11 = vp[11];
    const vp12 = vp[12], vp13 = vp[13], vp15 = vp[15];

    const triCount = (vertexCount / 3) | 0;
    for (let t = 0; t < triCount; t++) {
      const i0 = t * 30;
      const i1 = i0 + 10;
      const i2 = i0 + 20;

      // World positions
      let ax = data[i0], ay = data[i0 + 1], az = data[i0 + 2];
      let bx = data[i1], by = data[i1 + 1], bz = data[i1 + 2];
      let cx = data[i2], cy = data[i2 + 1], cz = data[i2 + 2];

      let wx0, wy0, wz0, wx1, wy1, wz1, wx2, wy2, wz2;
      if (isRoad) {
        wx0 = ax; wy0 = ay; wz0 = az;
        wx1 = bx; wy1 = by; wz1 = bz;
        wx2 = cx; wy2 = cy; wz2 = cz;
      } else {
        wx0 = m0 * ax + m4 * ay + m8 * az + m12;
        wy0 = m1 * ax + m5 * ay + m9 * az + m13;
        wz0 = m2 * ax + m6 * ay + m10 * az + m14;

        wx1 = m0 * bx + m4 * by + m8 * bz + m12;
        wy1 = m1 * bx + m5 * by + m9 * bz + m13;
        wz1 = m2 * bx + m6 * by + m10 * bz + m14;

        wx2 = m0 * cx + m4 * cy + m8 * cz + m12;
        wy2 = m1 * cx + m5 * cy + m9 * cz + m13;
        wz2 = m2 * cx + m6 * cy + m10 * cz + m14;
      }

      // Clip-space W
      const w0 = vp3 * wx0 + vp7 * wy0 + vp11 * wz0 + vp15;
      const w1 = vp3 * wx1 + vp7 * wy1 + vp11 * wz1 + vp15;
      const w2 = vp3 * wx2 + vp7 * wy2 + vp11 * wz2 + vp15;
      if (w0 <= 0.35 || w1 <= 0.35 || w2 <= 0.35) continue;

      const inv0 = 1 / w0, inv1 = 1 / w1, inv2 = 1 / w2;
      const sx0 = ((vp0 * wx0 + vp4 * wy0 + vp8 * wz0 + vp12) * inv0 + 1) * halfW;
      const sy0 = (1 - (vp1 * wx0 + vp5 * wy0 + vp9 * wz0 + vp13) * inv0) * halfH;
      const sx1 = ((vp0 * wx1 + vp4 * wy1 + vp8 * wz1 + vp12) * inv1 + 1) * halfW;
      const sy1 = (1 - (vp1 * wx1 + vp5 * wy1 + vp9 * wz1 + vp13) * inv1) * halfH;
      const sx2 = ((vp0 * wx2 + vp4 * wy2 + vp8 * wz2 + vp12) * inv2 + 1) * halfW;
      const sy2 = (1 - (vp1 * wx2 + vp5 * wy2 + vp9 * wz2 + vp13) * inv2) * halfH;

      // Frustum screen-bounds reject
      if (
        (sx0 < -80 && sx1 < -80 && sx2 < -80) ||
        (sx0 > W + 80 && sx1 > W + 80 && sx2 > W + 80) ||
        (sy0 < -80 && sy1 < -80 && sy2 < -80) ||
        (sy0 > H + 80 && sy1 > H + 80 && sy2 > H + 80)
      ) {
        continue;
      }

      // Backface culling in screen space (Y is downward, so CCW in 3D has negative 2D cross)
      const cross2d = (sx1 - sx0) * (sy2 - sy0) - (sy1 - sy0) * (sx2 - sx0);
      if (cross2d >= 0) continue;

      // World normal
      let nx = data[i0 + 3], ny = data[i0 + 4], nz = data[i0 + 5];
      if (!isRoad) {
        const wnx = m0 * nx + m4 * ny + m8 * nz;
        const wny = m1 * nx + m5 * ny + m9 * nz;
        const wnz = m2 * nx + m6 * ny + m10 * nz;
        const nl = Math.hypot(wnx, wny, wnz) || 1;
        nx = wnx / nl; ny = wny / nl; nz = wnz / nl;
      }

      const mat = data[i0 + 9];
      const br = data[i0 + 6] * tint[0];
      const bg = data[i0 + 7] * tint[1];
      const bb = data[i0 + 8] * tint[2];

      const midX = (wx0 + wx1 + wx2) * 0.3333;
      const midY = (wy0 + wy1 + wy2) * 0.3333;
      const midZ = (wz0 + wz1 + wz2) * 0.3333;

      let lr, lg, lb;
      if (mat < -0.5) {
        lr = br * 1.3;
        lg = bg * 1.3;
        lb = bb * 1.3;
      } else {
        const ndotl = Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]);
        const hemi = ny * 0.5 + 0.5;
        const ambR = gndCol[0] + (skyCol[0] - gndCol[0]) * hemi;
        const ambG = gndCol[1] + (skyCol[1] - gndCol[1]) * hemi;
        const ambB = gndCol[2] + (skyCol[2] - gndCol[2]) * hemi;

        let spec = 0;
        if (mat > 0.25) {
          const vx = camX - midX, vy = camY - midY, vz = camZ - midZ;
          const vl = Math.hypot(vx, vy, vz) || 1;
          const hx = sun[0] + vx / vl, hy = sun[1] + vy / vl, hz = sun[2] + vz / vl;
          const hl = Math.hypot(hx, hy, hz) || 1;
          const ndh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl);
          spec = Math.pow(ndh, 18) * mat * 0.6;
        }

        let headBoost = 0;
        if (hlPow > 0.1 && isRoad) {
          const ahead = -(midZ - hlPos[2]);
          const lat = Math.abs(midX - hlPos[0]);
          if (ahead > 0 && ahead < 32 && lat < 5 + ahead * 0.22) {
            headBoost = (1 - ahead / 32) * (1 - lat / (5 + ahead * 0.22)) * hlPow * 0.38;
          }
        }

        lr = br * (ambR * 0.72 + sunCol[0] * ndotl * 0.85 + headBoost) + spec;
        lg = bg * (ambG * 0.72 + sunCol[1] * ndotl * 0.85 + headBoost * 0.94) + spec;
        lb = bb * (ambB * 0.72 + sunCol[2] * ndotl * 0.85 + headBoost * 0.72) + spec;
      }

      if (flash > 0.01) {
        lr += (1.0 - lr) * flash;
        lg += (0.95 - lg) * flash;
        lb += (0.85 - lb) * flash;
      }

      const dx = midX - camX, dy = midY - camY, dz = midZ - camZ;
      const dist = Math.hypot(dx, dy, dz);
      let fogF = clamp((dist - fogNear) / fogRange, 0, 1);
      fogF = fogF * fogF;

      const fr = lr + (fogCol[0] - lr) * fogF;
      const fg = lg + (fogCol[1] - lg) * fogF;
      const fb = lb + (fogCol[2] - lb) * fogF;

      targetList.push({
        sx0, sy0, sx1, sy1, sx2, sy2,
        depth: (w0 + w1 + w2) * 0.3333,
        color: rgbStr(fr, fg, fb),
      });
    }
  }

  endFrame() {
    if (this.mode !== "canvas2d") return;
    const ctx = this.ctx2d;

    const drawList = (list, strokeSeam) => {
      list.sort((a, b) => b.depth - a.depth);
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        ctx.beginPath();
        ctx.moveTo(t.sx0, t.sy0);
        ctx.lineTo(t.sx1, t.sy1);
        ctx.lineTo(t.sx2, t.sy2);
        ctx.closePath();
        ctx.fillStyle = t.color;
        ctx.fill();
        if (strokeSeam) {
          ctx.strokeStyle = t.color;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    };

    // Draw road & snow terrain first, then 3D objects sorted back-to-front!
    drawList(this.roadTris, true);
    drawList(this.objTris, false);
  }

  project(x, y, z, cssWidth, cssHeight) {
    return projectPoint(this.viewProjMat, x, y, z, cssWidth, cssHeight);
  }
}
