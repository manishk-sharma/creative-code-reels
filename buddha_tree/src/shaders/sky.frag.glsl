uniform float uTime;
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uLow;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uStars;
uniform float uClouds;

varying vec3 vDir;

void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = mix(uLow, uMid, smoothstep(-0.02, 0.22, h));
  col = mix(col, uTop, smoothstep(0.12, 0.75, h));

  float s = max(dot(dir, uSunDir), 0.0);
  col += uSunColor * (pow(s, 7.0) * 0.06 + pow(s, 60.0) * 0.12 + smoothstep(0.9993, 0.9997, s) * 0.9);

  vec2 plane = dir.xz / (max(h, 0.0) + 0.28);
  float cloud = fbm3(vec3(plane * 1.7 + uTime * 0.006, uTime * 0.01));
  cloud = smoothstep(0.5, 0.82, cloud) * smoothstep(0.02, 0.28, h) * uClouds;
  col = mix(col, mix(uLow, vec3(1.0), 0.25) * (0.75 + 0.1 * uSunColor), cloud * 0.55);

  vec3 cell = dir * 180.0;
  float id = hash13(floor(cell));
  float star = step(0.9965, id) * (1.0 - smoothstep(0.0, 0.35, length(fract(cell) - 0.5)));
  col += star * uStars * (0.6 + 0.4 * sin(uTime * 1.5 + id * 900.0)) * smoothstep(0.02, 0.3, h);

  gl_FragColor = vec4(col, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
