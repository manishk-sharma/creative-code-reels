import { useFrame } from '@react-three/fiber'
import { env } from '../../store/runtime.js'

export default function Forest({ assets }) {
  useFrame(() => {
    assets.materials.forest.color.copy(env.forest)
  })
  return assets.forest.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)
}
