uniform float uTime;
uniform float uWind;
uniform float uGust;

// Layered sway that varies with position. Vertices sharing an anchor get the
// same offset, so leaves stay attached to the twigs that carry them.
vec3 windSway(vec3 anchor, float flex) {
  float phase = dot(anchor, vec3(0.31, 0.17, 0.23));
  float slow = sin(uTime * 0.6 + phase);
  float mid = sin(uTime * 1.37 + phase * 2.6 + 1.7);
  float fast = sin(uTime * 2.9 + phase * 6.3 + 0.4);
  float front = 0.5 + 0.5 * sin(anchor.x * 0.42 + anchor.z * 0.2 - uTime * 1.6);
  float gust = uGust * front;
  float amp = flex * uWind * (0.4 + gust * 0.7);
  return vec3(
    (slow * 0.55 + mid * 0.3 + fast * 0.15 + gust * 0.6) * amp,
    (mid * 0.14 - abs(slow) * 0.1) * amp,
    (sin(uTime * 0.5 + phase * 1.4 + 2.0) * 0.4 + fast * 0.12 + gust * 0.25) * amp
  );
}
