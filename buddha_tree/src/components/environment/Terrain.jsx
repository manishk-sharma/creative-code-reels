export default function Terrain({ assets }) {
  return (
    <group>
      <mesh geometry={assets.terrain} material={assets.materials.ground} receiveShadow />
      <primitive object={assets.stones} />
      <primitive object={assets.fallen} />
    </group>
  )
}
