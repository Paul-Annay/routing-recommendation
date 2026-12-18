import type { LayerSpecification, StyleSpecification } from 'maplibre-gl'
import { color } from '../../design/tokens/tokens'

export const BASEMAP_URL = 'https://tiles.openfreemap.org/styles/positron'

type Restyle = (layer: LayerSpecification) => LayerSpecification | null

const hidden: Restyle = () => null

/** Motorways in road colour, 1.5 px at country scale to 3 px when zoomed in. */
const motorway: Restyle = (layer) => ({
  ...(layer as Extract<LayerSpecification, { type: 'line' }>),
  paint: {
    'line-color': color.road,
    'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.5, 10, 3],
  },
})

/** Other roads are hairlines, and only from zoom 8. */
const hairline: Restyle = (layer) => ({
  ...(layer as Extract<LayerSpecification, { type: 'line' }>),
  minzoom: Math.max(layer.minzoom ?? 0, 8),
  paint: { 'line-color': color.road, 'line-width': 0.75 },
})

const fill =
  (fillColor: string, opacity = 1): Restyle =>
  (layer) => ({
    ...(layer as Extract<LayerSpecification, { type: 'fill' }>),
    paint: { 'fill-color': fillColor, 'fill-opacity': opacity },
  })

/** Place names in ink-2 on a 2 px paper halo. The glyph server only offers Noto Sans. */
const label =
  (textColor: string): Restyle =>
  (layer) => {
    const symbol = layer as Extract<LayerSpecification, { type: 'symbol' }>
    return {
      ...symbol,
      paint: {
        ...symbol.paint,
        'text-color': textColor,
        'text-halo-color': color.paper,
        'text-halo-width': 2,
        'text-halo-blur': 0,
      },
    }
  }

const BY_ID: Record<string, Restyle> = {
  background: (layer) => ({ ...layer, paint: { 'background-color': color.paper } }) as LayerSpecification,
  water: fill(color.water),
  park: fill(color.panelSunk, 0.6),
  landuse_residential: fill(color.panelSunk, 0.5),
  landcover_wood: fill(color.panelSunk, 0.4),
  waterway: (layer) => ({ ...layer, paint: { 'line-color': color.water } }) as LayerSpecification,
  highway_motorway_inner: motorway,
  highway_motorway_bridge_inner: motorway,
  highway_major_inner: hairline,
  highway_minor: hairline,
  boundary_2: (layer) => ({ ...layer, paint: { 'line-color': color.rule, 'line-width': 1.25 } }) as LayerSpecification,
  boundary_3: (layer) =>
    ({ ...layer, paint: { 'line-color': color.rule, 'line-width': 1, 'line-dasharray': [3, 2] } }) as LayerSpecification,
  water_name_point_label: label(color.ink3),
  water_name_line_label: label(color.ink3),
  label_state: label(color.ink3),
  airport: hidden,
  waterway_line_label: hidden,
  road_shield_us: hidden,
}

/**
 * The Field Atlas look on top of OpenFreeMap: paper land, quiet water, thin roads, ink labels, no
 * points of interest. Place names keep their layers in ink; any other fill or line the design
 * doesn't name (rails, runways, casings, buildings, road names and shields) is left out.
 */
export function atlasStyle(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.flatMap((layer) => {
    const restyle = BY_ID[layer.id] ?? (layer.type === 'symbol' && !layer.id.startsWith('highway') ? label(color.ink2) : hidden)
    const next = restyle(layer)
    return next ? [next] : []
  })
  return { ...style, layers }
}
