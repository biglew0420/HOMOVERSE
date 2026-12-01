import { EffectComposer, Bloom, N8AO, SMAA, Vignette, HueSaturation, BrightnessContrast } from '@react-three/postprocessing';
import type { QualitySettings } from '../lib/quality';

export function SceneEffects({ quality }: { quality: QualitySettings }) {
  if (!quality.ao && !quality.bloom && !quality.vignette && !quality.smaa && !quality.colorGrade) return null;
  return (
    <EffectComposer enableNormalPass={quality.ao} multisampling={0}>
      {quality.smaa ? <SMAA /> : <></>}
      {quality.ao ? <N8AO aoRadius={0.55} intensity={1.25} distanceFalloff={1} /> : <></>}
      {quality.bloom ? <Bloom luminanceThreshold={0.82} intensity={0.38} mipmapBlur radius={0.42} /> : <></>}
      {quality.colorGrade ? <HueSaturation hue={0.015} saturation={0.1} /> : <></>}
      {quality.colorGrade ? <BrightnessContrast brightness={-0.02} contrast={0.08} /> : <></>}
      {quality.vignette ? <Vignette eskil={false} offset={0.22} darkness={0.4} /> : <></>}
    </EffectComposer>
  );
}
