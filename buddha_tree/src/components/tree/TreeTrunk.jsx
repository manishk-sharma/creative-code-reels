export default function TreeTrunk({ assets }) {
  return (
    <mesh
      geometry={assets.trunk}
      material={assets.materials.wood}
      customDepthMaterial={assets.materials.woodDepth}
      castShadow
      receiveShadow
    />
  )
}
