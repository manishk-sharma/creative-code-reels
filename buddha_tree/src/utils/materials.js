import * as THREE from 'three'
import { uniforms } from '../store/runtime.js'
import { getTextures } from './textures.js'
import wind from '../shaders/wind.vert.glsl?raw'
import noise from '../shaders/noise.glsl?raw'
import leafVertex from '../shaders/leaves.vert.glsl?raw'
import leafFragment from '../shaders/leaves.frag.glsl?raw'

// Extends a built-in PBR material so lights, shadows and fog keep working.
function patch(material, key, parts) {
  material.onBeforeCompile = (shader) => {
    for (const name of parts.uniforms ?? []) shader.uniforms[name] = uniforms[name]
    const after = (source, chunk, code) =>
      code ? source.replace(`#include <${chunk}>`, (match) => `${match}\n${code}`) : source
    let vs = after(shader.vertexShader, 'common', parts.vertexPars)
    if (parts.begin) vs = vs.replace('#include <begin_vertex>', () => parts.begin)
    let fs = after(shader.fragmentShader, 'common', parts.fragmentPars)
    fs = after(fs, 'color_fragment', parts.color)
    fs = after(fs, 'normal_fragment_begin', parts.normal)
    fs = after(fs, 'emissivemap_fragment', parts.emissive)
    shader.vertexShader = vs
    shader.fragmentShader = fs
  }
  material.customProgramCacheKey = () => key
  return material
}

const depthMaterial = () =>
  new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })

const define = (material, name) => {
  material.defines = { ...material.defines, [name]: '' }
  return material
}

const WIND_UNIFORMS = ['uTime', 'uWind', 'uGust', 'uGrow']

const woodVertex = {
  uniforms: WIND_UNIFORMS,
  vertexPars: `${wind}
uniform float uGrow;
attribute vec3 aCenter;
attribute vec2 aGrow;
varying vec3 vSite;
varying float vUp;`,
  begin: `
    vec3 transformed = mix(aCenter, position, smoothstep(aGrow.x, aGrow.x + 2.4, uGrow));
    transformed += windSway(aCenter, aGrow.y);
    vSite = position;
    vUp = normal.y;`,
}

const leafVertexParts = {
  uniforms: WIND_UNIFORMS,
  vertexPars: `${wind}
uniform float uGrow;
attribute vec4 aLeaf;
varying vec4 vLeaf;
varying vec2 vLeafUv;
varying vec3 vCanopyNormal;`,
  begin: leafVertex,
}

const leafParts = (kind) => ({
  ...leafVertexParts,
  uniforms: [...WIND_UNIFORMS, 'uSunDir', 'uSunColor', 'uLeafTint', 'uTranslucency'],
  fragmentPars: leafFragment,
  color: 'diffuseColor.rgb = bodhiLeafColor();',
  normal: kind === 'attached' ? 'normal = normalize(mix(normal, vCanopyNormal, 0.55));' : '',
  emissive: 'totalEmissiveRadiance += bodhiLeafGlow(diffuseColor.rgb, normal, vViewPosition);',
})

const leafMaterial = () =>
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.58, metalness: 0 })

let cache

export function getMaterials() {
  if (cache) return cache
  const textures = getTextures()

  const wood = patch(
    new THREE.MeshStandardMaterial({
      ...textures.bark,
      roughness: 0.94,
      normalScale: new THREE.Vector2(1.5, 1.5),
    }),
    'bodhi-wood',
    {
      ...woodVertex,
      fragmentPars: `${noise}\nvarying vec3 vSite;\nvarying float vUp;`,
      color: `
        {
          float age = fbm3(vSite * 0.9);
          diffuseColor.rgb *= mix(vec3(0.78, 0.70, 0.62), vec3(1.18, 1.14, 1.08), age);
          float low = 1.0 - smoothstep(0.2, 2.6, vSite.y);
          float moss = low * smoothstep(0.42, 0.68, vnoise(vSite * 2.6) * 0.7 + vUp * 0.35 + 0.1);
          vec3 mossColor = vec3(0.055, 0.095, 0.02) * (0.7 + 0.6 * vnoise(vSite * 18.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, mossColor, moss * 0.8);
          diffuseColor.rgb *= mix(0.6, 1.0, smoothstep(-0.1, 0.7, vSite.y));
        }`,
    },
  )

  const stone = patch(
    new THREE.MeshStandardMaterial({ color: '#8d857a', roughness: 0.92 }),
    'bodhi-stone',
    {
      vertexPars: 'varying vec3 vSite;\nvarying float vUp;',
      begin: `
        vec3 transformed = vec3(position);
        vSite = position;
        vUp = normal.y;
        #ifdef USE_INSTANCING
          vSite += instanceMatrix[3].xyz;
        #endif`,
      fragmentPars: `${noise}\nvarying vec3 vSite;\nvarying float vUp;`,
      color: `
        {
          float grain = fbm3(vSite * 5.0);
          diffuseColor.rgb *= 0.6 + grain * 0.75;
          float moss = smoothstep(0.5, 0.78, fbm3(vSite * 2.1 + 4.0) + vUp * 0.12);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.11, 0.03), moss * 0.55);
        }`,
    },
  )

  const grass = patch(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 }),
    'bodhi-grass',
    {
      uniforms: ['uTime', 'uWind', 'uGust', 'uLeafTint', 'uSunDir', 'uSunColor'],
      vertexPars: `${wind}\n${noise}\nvarying vec3 vBlade;`,
      begin: `
        vec3 transformed = vec3(position);
        vec3 anchor = instanceMatrix[3].xyz;
        mat3 basis = mat3(instanceMatrix);
        float rise = clamp(position.y / 0.5, 0.0, 1.0);
        transformed += transpose(basis) * windSway(anchor, 0.85) / dot(basis[0], basis[0]) * rise * rise;
        vBlade = vec3(rise, vnoise(anchor * 0.35), hash13(anchor));`,
      fragmentPars: `
        varying vec3 vBlade;
        uniform vec3 uLeafTint;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;`,
      color: `
        {
          vec3 tipColor = mix(vec3(0.10, 0.19, 0.03), vec3(0.26, 0.25, 0.07), vBlade.y * vBlade.y);
          diffuseColor.rgb = mix(vec3(0.018, 0.04, 0.008), tipColor, vBlade.x);
          diffuseColor.rgb *= (0.75 + 0.5 * vBlade.z) * uLeafTint;
        }`,
      normal: 'normal = normalize(vNormal);',
      emissive: `
        {
          vec3 sunView = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          float back = pow(clamp(dot(-normalize(vViewPosition), sunView), 0.0, 1.0), 3.0);
          totalEmissiveRadiance += diffuseColor.rgb * uSunColor * back * 0.22 * vBlade.x;
        }`,
    },
  )

  cache = {
    wood,
    woodDepth: patch(depthMaterial(), 'bodhi-wood-depth', woodVertex),
    stone,
    grass,
    leaf: patch(define(leafMaterial(), 'LEAF_ATTACHED'), 'bodhi-leaf', leafParts('attached')),
    leafDepth: patch(define(depthMaterial(), 'LEAF_ATTACHED'), 'bodhi-leaf-depth', leafVertexParts),
    looseLeaf: patch(define(leafMaterial(), 'LEAF_LOOSE'), 'bodhi-leaf-loose', leafParts('loose')),
    plant: patch(define(leafMaterial(), 'LEAF_PLANT'), 'bodhi-leaf-plant', leafParts('plant')),
    ground: new THREE.MeshStandardMaterial({
      ...textures.ground,
      vertexColors: true,
      roughness: 1,
      normalScale: new THREE.Vector2(1.1, 1.1),
    }),
    forest: new THREE.MeshBasicMaterial({
      map: textures.forest,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
    }),
    statue: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    curls: new THREE.MeshStandardMaterial({ color: '#6f6250', roughness: 0.85 }),
  }

  return cache
}
