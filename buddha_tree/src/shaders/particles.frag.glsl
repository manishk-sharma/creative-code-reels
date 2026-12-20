uniform vec3 uColor;
uniform float uIntensity;

varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float glow = exp(-d * d * 4.5) * (1.0 - smoothstep(0.75, 1.0, d));
  float core = exp(-d * d * 40.0);
  gl_FragColor = vec4(uColor * uIntensity * (1.0 + core * 1.5), (glow * 0.6 + core * 0.4) * vAlpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
