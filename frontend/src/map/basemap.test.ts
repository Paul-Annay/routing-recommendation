import type { LayerSpecification, StyleSpecification } from 'maplibre-gl'
import { describe, expect, it } from 'vitest'
import { color } from '../../design/tokens/tokens'
import { atlasStyle } from './basemap'

const layer = (id: string, type: LayerSpecification['type']) =>
  ({ id, type, source: 'openmaptiles', 'source-layer': 'x', paint: {} }) as LayerSpecification

const style = (layers: LayerSpecification[]): StyleSpecification => ({ version: 8, sources: {}, layers })

describe('atlasStyle', () => {
  const result = atlasStyle(
    style([
      { id: 'background', type: 'background', paint: { 'background-color': '#fff' } },
      layer('water', 'fill'),
      layer('highway_motorway_inner', 'line'),
      layer('highway_motorway_casing', 'line'),
      layer('railway', 'line'),
      layer('building', 'fill'),
      layer('label_city', 'symbol'),
      layer('highway-shield-us-interstate', 'symbol'),
      layer('airport', 'symbol'),
    ]),
  )
  const byId = Object.fromEntries(result.layers.map((l) => [l.id, l])) as Record<string, LayerSpecification>

  it('paints the land paper and the water blue-grey', () => {
    expect(byId.background.paint).toEqual({ 'background-color': color.paper })
    expect(byId.water.paint).toMatchObject({ 'fill-color': color.water })
  })

  it('keeps motorways in road colour and drops casings, rails, buildings, shields and points of interest', () => {
    expect(byId.highway_motorway_inner.paint).toMatchObject({ 'line-color': color.road })
    expect(Object.keys(byId)).toEqual(['background', 'water', 'highway_motorway_inner', 'label_city'])
  })

  it('writes place names in ink on a paper halo', () => {
    expect(byId.label_city.paint).toMatchObject({
      'text-color': color.ink2,
      'text-halo-color': color.paper,
      'text-halo-width': 2,
    })
  })
})
