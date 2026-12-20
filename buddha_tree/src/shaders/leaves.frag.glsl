varying vec4 vLeaf;
varying vec2 vLeafUv;
varying vec3 vCanopyNormal;

uniform vec3 uLeafTint;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uTranslucency;

vec3 bodhiLeafColor() {
  float r = vLeaf.z;
  vec3 col = mix(vec3(0.030, 0.095, 0.016), vec3(0.135, 0.265, 0.035), fract(r * 17.31));
  col = mix(col, vec3(0.42, 0.36, 0.05), smoothstep(0.84, 1.0, fract(r * 43.7)) * 0.7);
#ifdef LEAF_LOOSE
  col = mix(vec3(0.34, 0.25, 0.04), vec3(0.17, 0.075, 0.022), fract(r * 29.3));
#endif
  float x = abs(vLeafUv.x);
  float y = vLeafUv.y;
  float stem = step(y, -0.5);

  // Fade the vein pattern out before it can shimmer at a distance.
  float near = 1.0 - smoothstep(0.05, 0.3, fwidth(y) * 8.0);
  float midrib = 1.0 - smoothstep(0.004, 0.016, x);
  float side = abs(fract((y - x * 0.75) * 8.0) - 0.5);
  float veins = (1.0 - smoothstep(0.03, 0.10, side)) * (1.0 - smoothstep(0.05, 0.42, x)) * 0.45;
  col = mix(col, col * 1.9 + vec3(0.03, 0.035, 0.0), max(midrib, veins) * near * (1.0 - stem));
  col = mix(col, vec3(0.16, 0.15, 0.04), stem);
  return col * uLeafTint * mix(0.55, 1.0, vLeaf.w);
}

// Cheap translucency: light arriving from behind the blade, stronger toward the sun.
vec3 bodhiLeafGlow(vec3 albedo, vec3 n, vec3 viewPos) {
  vec3 sunView = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  float toward = pow(clamp(dot(-normalize(viewPos), sunView), 0.0, 1.0), 4.0);
  float through = clamp(dot(-n, sunView), 0.0, 1.0);
  return albedo * uSunColor * (toward * 0.85 + through * 0.28) * vLeaf.w * uTranslucency;
}
