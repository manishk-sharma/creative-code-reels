attribute vec4 aSeed;

uniform float uTime;
uniform float uWind;
uniform float uViewH;
uniform float uAmount;
uniform float uSize;

varying float vAlpha;

const float TAU = 6.2831853;

void main() {
  vec3 p = position;
  float alpha = 1.0;

#if KIND == 0
  // Floating dust
  float t = uTime * (0.25 + aSeed.x * 0.35);
  p.x += sin(t * 0.7 + aSeed.y * TAU) * (0.7 + uWind * 0.6);
  p.z += cos(t * 0.6 + aSeed.z * TAU) * 0.9;
  p.y = mod(position.y + uTime * 0.07 * (0.4 + aSeed.x), 9.0);
  alpha = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (0.6 + aSeed.y) + aSeed.z * TAU), 2.0);
  alpha *= smoothstep(0.0, 0.8, p.y) * (1.0 - smoothstep(7.5, 9.0, p.y));
#elif KIND == 1
  // Fireflies
  float t = uTime * (0.3 + aSeed.x * 0.3);
  p.x += sin(t + aSeed.y * TAU) * 1.3 + sin(t * 2.3 + aSeed.z * TAU) * 0.35;
  p.z += cos(t * 0.8 + aSeed.x * TAU) * 1.3;
  p.y += sin(t * 1.4 + aSeed.y * 9.0) * 0.45;
  alpha = pow(0.5 + 0.5 * sin(uTime * (0.9 + aSeed.z * 0.9) + aSeed.x * TAU), 5.0);
#elif KIND == 2
  // Motes rising around the statue
  float life = fract(uTime * (0.045 + aSeed.x * 0.05) + aSeed.y);
  float a = aSeed.z * TAU + life * 2.4;
  float r = mix(1.1, 2.5, aSeed.x) * (1.0 - life * 0.35);
  p = vec3(cos(a) * r, life * 3.8 - 0.2, sin(a) * r);
  alpha = sin(life * 3.14159);
#else
  // Slow orbiting ring
  float a = aSeed.y * TAU + uTime * (0.10 + aSeed.x * 0.07);
  float r = 1.45 + aSeed.z * 0.35;
  p = vec3(cos(a) * r, 0.95 + sin(a * 2.0 + aSeed.x * TAU) * 0.25 + aSeed.x * 0.5, sin(a) * r);
  alpha = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(a * 3.0 + uTime * 0.5), 2.0);
#endif

  alpha *= smoothstep(aSeed.w, aSeed.w + 0.08, uAmount * 1.08);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = max(-mv.z, 0.01);
  vAlpha = alpha * smoothstep(0.4, 1.8, dist);
  gl_PointSize = clamp(uSize * (0.5 + aSeed.z) * projectionMatrix[1][1] * uViewH * 0.5 / dist, 1.0, 90.0);
  gl_Position = projectionMatrix * mv;
}
