import * as THREE from 'three';
import { seededRandom } from './stops.js';
import { stopCrop, stopHorizon, stopMotion } from './framing.js';

const vertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export function createLook(renderer) {
  const frame = new THREE.WebGLRenderTarget(1, 1, {
    // Store encoded values: eight linear bits leave visible rings in the night scenes.
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, colorSpace: THREE.SRGBColorSpace
  });
  const flat = new THREE.Camera();
  const quad = new THREE.PlaneGeometry(2, 2);
  const outside = new THREE.Scene();
  const finish = new THREE.Scene();
  const street = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: vertex,
    uniforms: {
      plate: { value: null }, reveal: { value: 0 }, anchor: { value: new THREE.Vector2() },
      aspect: { value: 1 }, travel: { value: 0 }, lamp: { value: 0 }, time: { value: 0 },
      dawn: { value: 0 }, flash: { value: 0 }, aperture: { value: new THREE.Vector4() }, crop: { value: new THREE.Vector4() },
      front: { value: 0 }, heading: { value: new THREE.Vector2() }, lens: { value: new THREE.Vector2(1, 1) }, eye: { value: 1.8 },
      snow: { value: 0 }, skyline: { value: 0.5 }, beams: { value: 1 }
    },
    fragmentShader: `
      uniform sampler2D plate;
      uniform float reveal, aspect, travel, lamp, time, dawn, flash;
      uniform vec2 anchor;
      uniform vec4 aperture, crop;
      uniform float front, eye, snow, skyline, beams;
      uniform vec2 heading, lens;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float ripple(vec2 p) {
        vec2 cell = floor(p);
        vec2 blend = smoothstep(0.0, 1.0, fract(p));
        return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x),
          mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x), blend.y);
      }
      // The road as the driver sees it: every pixel is a ray that meets the ground or the trees.
      vec3 roadAhead() {
        vec2 ray = (vUv - heading) * 2.0 * lens;
        float along = travel * 9.0;
        float spread = exp(-ray.x * ray.x * 5.5);
        vec3 sky = mix(vec3(0.0011, 0.0016, 0.0014), vec3(0.0052, 0.0064, 0.0058), snow) * (1.0 + 1.6 * exp(-abs(ray.y) * 9.0));
        float ridge = 0.035 + 0.060 * ripple(vec2(ray.x * 7.0, 3.0)) + 0.028 * ripple(vec2(ray.x * 31.0, 9.0));
        vec3 color = ray.y < ridge ? sky * 0.38 : sky;
        if (ray.y < -0.004) {
          float depth = eye / -ray.y;
          float across = ray.x * depth + 1.45;
          float reach = exp(-depth * 0.085) * smoothstep(0.6, 4.6, depth);
          float grain = ripple(vec2(across * 9.0, (depth + along) * 5.0));
          float patches = ripple(vec2(across * 0.9, (depth + along) * 0.45));
          float verge = smoothstep(3.1, 3.5, abs(across - 0.2) + grain * 0.22);
          float line = (1.0 - smoothstep(0.05, 0.09, abs(across))) * step(0.42, fract((depth + along) / 5.5));
          float edge = 1.0 - smoothstep(0.04, 0.08, abs(abs(across - 0.2) - 3.0));
          vec3 tar = vec3(0.036, 0.040, 0.033) * (0.45 + 0.55 * grain) * (0.55 + 0.75 * patches);
          tar += vec3(0.19, 0.19, 0.145) * (line * 0.75 + edge * 0.28) * (0.35 + 0.65 * grain);
          tar += vec3(0.060, 0.064, 0.048) * pow(patches, 3.0) * spread;
          vec3 grass = vec3(0.021, 0.027, 0.015) * (0.25 + 1.1 * grain);
          vec3 cover = vec3(0.155, 0.172, 0.170) * (0.62 + 0.38 * patches) * (0.80 + 0.20 * grain);
          float rut = exp(-pow((abs(across - 1.45) - 0.72) * 4.6, 2.0));
          cover *= 1.0 - 0.52 * rut;
          vec3 ground = mix(mix(tar, grass, verge), cover, snow * 0.94);
          color = mix(sky * 0.5, ground, clamp(reach * (0.16 + 1.25 * spread) * beams, 0.0, 1.0));
        }
        for (int i = 0; i < 9; i++) {
          float spot = float(i) + 1.0;
          float depth = spot * 5.0 - mod(along, 5.0) + 1.2;
          float id = floor(along / 5.0) + spot;
          for (int j = 0; j < 2; j++) {
            float flank = j == 0 ? -1.0 : 1.0;
            float seedling = hash(vec2(id, flank * 7.0));
            float x = (flank * (4.4 + 2.6 * seedling) - 1.25) / depth;
            float bend = (ray.y * depth + eye) * 0.05 * (seedling - 0.5) / depth;
            float thick = (0.11 + 0.13 * hash(vec2(id, flank * 3.0))) / depth;
            float bark = 1.0 - smoothstep(thick * 0.72, thick, abs(ray.x - x - bend));
            bark *= step(-eye / depth, ray.y) * step(ray.y, (4.5 + 3.0 * seedling) / depth);
            float lit = exp(-depth * 0.095) * exp(-ray.x * ray.x * 1.7) * beams;
            vec3 wood = vec3(0.050, 0.052, 0.036) * lit * (0.35 + 0.65 * hash(floor(vec2(ray.x * 260.0, ray.y * 60.0))));
            color = mix(color, wood + snow * vec3(0.03) * lit * step(thick * 0.1, ray.x - x - bend), bark);
          }
        }
        return color;
      }
      void main() {
        vec2 pos = vUv - anchor;
        vec2 opening = (vUv - aperture.xy) / max(aperture.zw, vec2(0.02));
        vec2 art = crop.xy + opening * crop.zw;
        // Continue the street as a fading reflection beyond the painted plate.
        vec2 sampleUv = clamp(1.0 - abs(1.0 - mod(art, 2.0)), 0.004, 0.996);
        vec3 painted = texture2D(plate, sampleUv).rgb;
        float beyond = length(max(abs(art - 0.5) - 0.5, 0.0));
        if (snow > 0.0) {
          // Lay snow on the ground and on every edge that faces the sky.
          float shade = dot(painted, vec3(0.3, 0.55, 0.15));
          float above = dot(texture2D(plate, clamp(sampleUv + vec2(0.0, 0.0065), 0.004, 0.996)).rgb, vec3(0.3, 0.55, 0.15));
          float floorMask = smoothstep(skyline + 0.075, skyline + 0.17, 1.0 - sampleUv.y);
          float drift = 0.72 + 0.28 * ripple(vec2(sampleUv.x * 46.0, sampleUv.y * 120.0)) * (0.6 + 0.4 * ripple(sampleUv * 9.0));
          // Only broad light survives on snow; the painted puddles underneath must not show through.
          vec3 broad = vec3(0.0);
          for (int i = 0; i < 6; i++) {
            float angle = float(i) * 1.0472;
            broad += texture2D(plate, clamp(sampleUv + vec2(cos(angle) * 0.085, sin(angle) * 0.05), 0.004, 0.996)).rgb;
          }
          float glow = sqrt(dot(broad, vec3(0.3, 0.55, 0.15)) / 6.0);
          vec3 cover = vec3(0.90, 0.99, 1.02) * (0.13 + 0.92 * glow) * drift;
          float cap = smoothstep(0.006, 0.05, shade - above) * (1.0 - floorMask);
          painted = mix(painted, cover, max(floorMask * 0.97, cap * 0.75) * snow);
          painted += snow * vec3(0.0022, 0.0030, 0.0033);
        }
        painted *= mix(1.0, mix(0.16, 0.55, dawn), smoothstep(0.0, 0.55, beyond));

        // Roadside shapes run the same way as the lamps, toward the rear.
        float roll = vUv.x * 4.5 - travel * 2.9;
        float cell = floor(roll);
        float jitter = hash(vec2(cell, 4.0));
        float localX = fract(roll);
        float pole = 1.0 - smoothstep(0.011, 0.023, abs(localX - 0.38));
        pole *= step(-0.18, pos.y) * step(pos.y, 0.38);
        float trunk = 1.0 - smoothstep(0.022, 0.075, abs(localX - 0.75 - pos.y * 0.17));
        trunk *= smoothstep(-0.18, -0.12, pos.y) * step(pos.y, 0.43);
        vec2 crown = vec2((localX - 0.82) * 2.4, (pos.y - 0.21 - 0.18 * jitter) * 2.1);
        float tree = max(trunk, 1.0 - smoothstep(0.14, 0.37, length(crown)));
        float silhouette = max(pole, tree * step(0.44, jitter));

        float lampX = pos.x * aspect - (lamp - 0.5) * 0.69;
        vec2 halo = vec2(lampX, pos.y - 0.17);
        float glow = exp(-dot(halo, halo) * 24.0);
        float pulse = pow(max(0.0, sin(3.14159 * lamp)), 7.0);
        float below = anchor.y - vUv.y;
        float waves = ripple(vec2(vUv.x * 9.0 - travel * 2.0, below * 78.0)) * 0.65 +
          ripple(vec2(vUv.x * 21.0 - travel * 4.6, below * 143.0)) * 0.35;
        float spread = lampX + (waves - 0.5) * 0.09;
        float wet = smoothstep(0.0, 0.11, below) * exp(-spread * spread * 150.0) * (0.25 + waves) * (1.0 - snow);
        vec3 night = vec3(0.0021, 0.0026, 0.0021) * (1.0 - silhouette * 0.72) * (0.6 + pos.y) +
          pulse * (glow * 0.037 * (1.0 - silhouette * 0.95) + wet * 0.019) * vec3(0.90, 0.91, 0.67);
        float spill = exp(-dot(opening * 0.62, opening * 0.62));
        painted *= mix(0.86 + spill * 0.28, 1.12, dawn);
        // Headlights wash the stop in a cold cone.
        float cone = exp(-dot(opening * vec2(0.9, 1.3), opening * vec2(0.9, 1.3)) * 1.6);
        painted = painted * (1.0 + flash * (0.9 + 3.4 * cone)) + flash * cone * vec3(0.034, 0.039, 0.030);
        vec3 view = mix(night, painted, reveal);
        if (front > 0.0) view = mix(view, roadAhead(), smoothstep(0.25, 0.85, front));
        gl_FragColor = vec4(view, 1.0);
        #include <colorspace_fragment>
      }`
  });
  const post = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: vertex,
    uniforms: {
      source: { value: frame.texture }, time: { value: 0 }, dark: { value: 0 }, dawn: { value: 0 },
      pixel: { value: new THREE.Vector2() }, reflection: { value: new THREE.Vector4() }
    },
    fragmentShader: `
      uniform sampler2D source;
      uniform float time, dark, dawn;
      uniform vec2 pixel;
      uniform vec4 reflection;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ordered(vec2 p) {
        vec2 a = mod(floor(p), 2.0);
        vec2 b = mod(floor(p * 0.5), 2.0);
        return (4.0 * (2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y) +
          2.0 * b.x + 3.0 * b.y - 4.0 * b.x * b.y + 0.5) / 16.0;
      }
      void main() {
        vec3 color = texture2D(source, vUv).rgb;
        float split = pixel.x * dark * 1.5;
        color.r = texture2D(source, vUv + vec2(split, 0.0)).r;
        color.b = texture2D(source, vUv - vec2(split, 0.0)).b;
        color = pow(max(color, 0.0), vec3(0.80));
        color *= mix(vec3(0.82, 1.0, 0.86), vec3(1.06, 0.96, 0.87), dawn);
        float vignette = 1.0 - smoothstep(0.23, 0.76, length((vUv - 0.5) * vec2(1.0, 0.84))) * 0.48;
        float mirror = step(reflection.x, vUv.x) * step(vUv.x, reflection.z) *
          step(reflection.y, vUv.y) * step(vUv.y, reflection.w);
        color *= mix(vignette, 1.0, mirror * 0.88);
        float noise = hash(gl_FragCoord.xy + floor(time * 12.0) * 17.0) - 0.5;
        color += noise * (0.011 / 3.0);
        // Even steps in perceived brightness keep night gradients free of hard rings.
        vec3 tone = pow(max(color, 0.0), vec3(1.0 / 2.2));
        tone = floor(tone * 58.0 + mix(0.5, ordered(gl_FragCoord.xy), 0.6)) / 58.0;
        color = pow(tone, vec3(2.2));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`
  });
  for (const [scene, material] of [[outside, street], [finish, post]]) {
    const mesh = new THREE.Mesh(quad, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  return {
    frame,
    resize(width, height) {
      frame.setSize(width, height);
      post.uniforms.pixel.value.set(1 / width, 1 / height);
    },
    begin(plate, view, anchor, aperture, travel, lamp, camera, heading) {
      const uniforms = street.uniforms;
      uniforms.plate.value = plate;
      uniforms.anchor.value.copy(anchor);
      uniforms.aperture.value.copy(aperture);
      uniforms.crop.value.fromArray(stopCrop(view.stopKind));
      const { reveal, shift } = stopMotion(view);
      uniforms.crop.value.x += shift;
      uniforms.aspect.value = camera.aspect;
      uniforms.front.value = view.ahead?.turn ?? 0;
      uniforms.heading.value.set(heading.x, heading.y);
      const reach = Math.tan(camera.fov * Math.PI / 360);
      uniforms.lens.value.set(reach * camera.aspect, reach);
      uniforms.eye.value = heading.z;
      uniforms.snow.value = view.snow ? 1 : 0;
      uniforms.skyline.value = stopHorizon(view.stopKind);
      uniforms.beams.value = view.stall ? 0.1 : 1;
      uniforms.travel.value = travel;
      uniforms.lamp.value = lamp;
      uniforms.time.value = view.time;
      uniforms.reveal.value = reveal;
      uniforms.flash.value = view.flash;
      uniforms.dawn.value = view.stopKind === 'son' ? 1 : 0;
      renderer.setRenderTarget(frame);
      renderer.clear();
      renderer.render(outside, flat);
      renderer.clearDepth();
    },
    composite(view, rect) {
      post.uniforms.reflection.value.set(rect.x / frame.width, rect.y / frame.height,
        (rect.x + rect.w) / frame.width, (rect.y + rect.h) / frame.height);
      post.uniforms.time.value = view.time;
      post.uniforms.dark.value = view.dark ? 1 : 0;
      post.uniforms.dawn.value = view.stopKind === 'son' ? 1 : 0;
      renderer.setRenderTarget(null);
      renderer.render(finish, flat);
    },
    dispose() {
      frame.dispose();
      quad.dispose();
      street.dispose();
      post.dispose();
    }
  };
}

export function createSurfaceMaps() {
  const random = seededRandom(31337);
  function canvas(w, h) {
    const image = document.createElement('canvas');
    [image.width, image.height] = [w, h];
    return image.getContext('2d');
  }
  const vinyl = canvas(128, 128);
  vinyl.fillStyle = '#818577';
  vinyl.fillRect(0, 0, 128, 128);
  for (let index = 0; index < 8500; index++) {
    const shade = Math.floor(55 + random() * 115);
    vinyl.fillStyle = `rgb(${shade} ${shade} ${shade} / 30%)`;
    vinyl.fillRect(random() * 128, random() * 128, 1 + random() * 2, 1 + random() * 2);
  }
  for (let index = 0; index < 48; index++) {
    const x = random() * 128;
    const y = random() * 128;
    vinyl.fillStyle = index % 2 ? '#22251934' : '#c3bca540';
    vinyl.fillRect(x, y, 3 + random() * 22, 1);
  }

  const residue = canvas(192, 192);
  const mist = residue.createRadialGradient(98, 89, 3, 98, 89, 91);
  mist.addColorStop(0, '#b5cbb275');
  mist.addColorStop(0.65, '#adbaa54c');
  mist.addColorStop(1, '#a1b5a000');
  residue.fillStyle = mist;
  residue.fillRect(0, 0, 192, 192);
  for (let index = 0; index < 1800; index++) {
    const x = random() * 192;
    const y = random() * 192;
    const radius = Math.hypot((x - 98) / 98, (y - 89) / 89);
    if (radius > 0.9) continue;
    residue.fillStyle = index % 2 ? '#c7d3bb75' : '#37483e49';
    residue.fillRect(x, y, 0.5 + random() * 1.3, 0.6 + random() * 2);
  }
  residue.save();
  residue.translate(93, 105);
  residue.rotate(-0.32);
  residue.fillStyle = '#c6d5b678';
  residue.beginPath();
  residue.ellipse(0, 0, 22, 24, 0, 0, Math.PI * 2);
  residue.fill();
  residue.lineCap = 'round';
  for (const [x, y, endX, endY, size] of [[-16, -8, -29, -36, 8], [-13, -19, -17, -62, 7],
    [-2, -21, -1, -69, 7], [8, -18, 13, -61, 7], [15, -12, 24, -45, 6]]) {
    residue.beginPath();
    residue.strokeStyle = '#b6c3aa87';
    residue.lineWidth = size;
    residue.moveTo(x, y);
    residue.lineTo(endX, endY);
    residue.stroke();
  }
  residue.restore();
  residue.fillStyle = '#bec6ad46';
  for (const [x, y, height] of [[71, 113, 38], [96, 126, 43], [118, 113, 16], [123, 119, 31]]) {
    residue.fillRect(x, y, 1.4, height);
  }
  const surface = new THREE.CanvasTexture(vinyl.canvas);
  surface.colorSpace = THREE.SRGBColorSpace;
  surface.wrapS = surface.wrapT = THREE.RepeatWrapping;
  const print = new THREE.CanvasTexture(residue.canvas);
  print.colorSpace = THREE.SRGBColorSpace;
  return { surface, print };
}
