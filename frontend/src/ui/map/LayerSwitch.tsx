import type { HeatmapLayer } from '../../trip/heatmap'
import { cx } from '../cx'
import { Segmented } from '../primitives/Segmented'
import css from './MapOverlays.module.css'

const LAYERS: { value: HeatmapLayer; label: string }[] = [
  { value: 'risk', label: 'Risk' },
  { value: 'wind', label: 'Wind' },
  { value: 'rain', label: 'Rain' },
  { value: 'snow', label: 'Snow' },
]

export function LayerSwitch({ value, onChange }: { value: HeatmapLayer; onChange: (layer: HeatmapLayer) => void }) {
  return (
    <div className={cx(css.float, css.layers)}>
      <Segmented label="Weather layer" options={LAYERS} value={value} onChange={onChange} />
    </div>
  )
}
