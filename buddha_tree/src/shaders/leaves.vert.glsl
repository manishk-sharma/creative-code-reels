// Replaces <begin_vertex>. aLeaf = (birth, flex, random, occlusion).
vLeaf = aLeaf;
vLeafUv = uv;
vec3 transformed = vec3(position);
vec3 anchor = instanceMatrix[3].xyz;
mat3 basis = mat3(instanceMatrix);
float unscale = 1.0 / dot(basis[0], basis[0]);

#if defined(LEAF_ATTACHED)
  float ph = aLeaf.z * 6.2831853;
  float flutter = uWind * (0.35 + uGust);
  float roll = sin(uTime * (2.2 + aLeaf.z * 2.6) + ph) * flutter * 0.6;
  float nod = sin(uTime * (1.4 + aLeaf.z * 1.7) + ph * 1.7 + anchor.x * 0.6) * flutter * 0.4;
  float cr = cos(roll);
  float sr = sin(roll);
  transformed.xz = mat2(cr, sr, -sr, cr) * transformed.xz;
  float cn = cos(nod);
  float sn = sin(nod);
  transformed.yz = mat2(cn, sn, -sn, cn) * transformed.yz;
  transformed *= smoothstep(aLeaf.x, aLeaf.x + 0.9, uGrow);
  transformed += transpose(basis) * windSway(anchor, aLeaf.y) * unscale;
#elif defined(LEAF_PLANT)
  transformed += transpose(basis) * windSway(anchor, 0.5) * unscale * position.y * position.y;
#else
  transformed *= smoothstep(16.0, 19.0, uGrow);
#endif

vCanopyNormal = normalize(normalMatrix * normalize(anchor - vec3(0.0, 6.0, 0.0)));
