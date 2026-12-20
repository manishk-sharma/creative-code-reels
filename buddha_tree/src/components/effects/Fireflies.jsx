import { env } from '../../store/runtime.js'
import { useStore } from '../../store/useStore.js'
import ParticleField from './ParticleField.jsx'

const amount = () => env.fireflies * useStore.getState().particles

export default function Fireflies({ tier }) {
  return (
    <ParticleField
      kind={1}
      count={tier.fireflies}
      color="#e2f07a"
      size={0.11}
      intensity={2.4}
      amount={amount}
    />
  )
}
