import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { RISK_COLOR, RISK_LABEL, RISK_LEVELS } from '../trip/explain'
import type { HeatmapLayer } from '../trip/heatmap'

const LAYERS: { value: HeatmapLayer; label: string }[] = [
  { value: 'risk', label: 'Risk' },
  { value: 'wind', label: 'Wind' },
  { value: 'rain', label: 'Rain' },
  { value: 'snow', label: 'Snow' },
]

export function HeatLayerPicker({ value, onChange }: { value: HeatmapLayer; onChange: (layer: HeatmapLayer) => void }) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      onChange={(_, layer: HeatmapLayer | null) => layer && onChange(layer)}
      aria-label="Weather shown on the map"
      sx={{ bgcolor: 'background.paper' }}
    >
      {LAYERS.map((layer) => (
        <ToggleButton key={layer.value} value={layer.value}>
          {layer.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}

export function RiskLegend() {
  return (
    <Paper variant="outlined" sx={{ px: 1.5, py: 1 }}>
      <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
        {RISK_LEVELS.map((level) => (
          <Stack key={level} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: RISK_COLOR[level] }} />
            <Typography variant="caption">{RISK_LABEL[level]}</Typography>
          </Stack>
        ))}
      </Stack>
    </Paper>
  )
}
