import { env, uniforms } from '../../store/runtime.js'
import { useStore } from '../../store/useStore.js'
import ParticleField from './ParticleField.jsx'

const amount = () =>
  env.dust * (0.25 + 0.75 * uniforms.uEnergy.value) * useStore.getState().particles

export default function GoldenParticles({ tier }) {
  return (
    <ParticleField
      kind={0}
      count={tier.dust}
      color="#ffd591"
      size={0.04}
      intensity={1.3}
      amount={amount}
    />
  )
}
