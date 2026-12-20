export default function TreeBranches({ assets }) {
  return (
    <mesh
      geometry={assets.branches}
      material={assets.materials.wood}
      customDepthMaterial={assets.materials.woodDepth}
      castShadow
      receiveShadow
    />
  )
}
