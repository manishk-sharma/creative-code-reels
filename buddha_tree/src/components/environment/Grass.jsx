export default function Grass({ assets }) {
  return (
    <group>
      <primitive object={assets.grass} />
      <primitive object={assets.plants} />
    </group>
  )
}
