export default function TreeRoots({ assets }) {
  return (
    <mesh
      geometry={assets.roots}
      material={assets.materials.wood}
      customDepthMaterial={assets.materials.woodDepth}
      castShadow
      receiveShadow
    />
  )
}
