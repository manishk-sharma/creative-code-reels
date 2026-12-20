import {
  Bloom,
  BrightnessContrast,
  DepthOfField,
  EffectComposer,
  HueSaturation,
  N8AO,
  SMAA,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useStore } from '../../store/useStore.js'

export default function PostProcessing({ tier }) {
  const dof = useStore((s) => s.dof)
  return (
    <EffectComposer key={`${tier.name}-${dof}`} multisampling={0}>
      {tier.ao && <N8AO halfRes aoRadius={0.7} distanceFalloff={1} intensity={2} />}
      {dof && <DepthOfField target={[0, 2, 2]} worldFocusRange={26} bokehScale={1.6} />}
      <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.92} luminanceSmoothing={0.25} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <HueSaturation saturation={0.06} />
      <BrightnessContrast contrast={0.06} />
      <Vignette offset={0.28} darkness={0.55} />
      <SMAA />
    </EffectComposer>
  )
}
