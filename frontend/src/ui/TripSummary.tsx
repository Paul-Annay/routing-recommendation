import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import {
  formatDuration,
  formatMiles,
  RISK_COLOR,
  RISK_LABEL,
  RISK_LEVELS,
  routeById,
  routeNumber,
  topRoute,
  whyChosen,
  whyNotChosen,
} from '../trip/explain'
import { clockAt } from '../trip/time'
import type { PlannedRoute, TripPlan } from '../trip/types'

interface TripSummaryProps {
  plan: TripPlan
  selectedRouteId: string
  onSelectRoute: (routeId: string) => void
}

export function TripSummary({ plan, selectedRouteId, onSelectRoute }: TripSummaryProps) {
  const best = topRoute(plan)
  const blocked = plan.recommendation.route_id === null
  return (
    <Stack spacing={1.5}>
      {blocked ? (
        <Alert severity="error" variant="filled">
          <AlertTitle>Don’t depart at this time</AlertTitle>
          Every route has a No Travel stretch. If you must go, route {routeNumber(plan, best.id)} is the
          least risky. Try a later departure.
        </Alert>
      ) : (
        <Alert severity={RISK_LEVELS.slice(2).some((l) => best.miles_by_level[l] > 0) ? 'warning' : 'success'}>
          <AlertTitle>
            Take route {routeNumber(plan, best.id)}: {best.name}
          </AlertTitle>
          {whyChosen(plan)}
        </Alert>
      )}
      {plan.notices.map((notice) => (
        <Alert key={notice} severity="info">
          {notice}
        </Alert>
      ))}
      {plan.recommendation.ranking.map((routeId) => (
        <RouteCard
          key={routeId}
          plan={plan}
          route={routeById(plan, routeId)}
          selected={routeId === selectedRouteId}
          onSelect={() => onSelectRoute(routeId)}
        />
      ))}
    </Stack>
  )
}

interface RouteCardProps {
  plan: TripPlan
  route: PlannedRoute
  selected: boolean
  onSelect: () => void
}

function RouteCard({ plan, route, selected, onSelect }: RouteCardProps) {
  const isTop = plan.recommendation.ranking[0] === route.id
  const blocked = plan.recommendation.route_id === null
  return (
    <Card variant="outlined" sx={{ borderColor: selected ? 'primary.main' : undefined, borderWidth: selected ? 2 : 1 }}>
      <CardActionArea onClick={onSelect} aria-pressed={selected} sx={{ p: 1.5 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
          <Box
            sx={{
              width: 24, height: 24, borderRadius: '50%', bgcolor: selected ? 'primary.main' : 'grey.500',
              color: 'common.white', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700,
            }}
          >
            {routeNumber(plan, route.id)}
          </Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
            {route.name}
          </Typography>
          {isTop && <Chip size="small" color={blocked ? 'error' : 'success'} label={blocked ? 'Least risky' : 'Best'} />}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {formatMiles(route.distance_miles)} · {formatDuration(route.drive_minutes)} · arrives{' '}
          {clockAt(route.arrival, 0)} local
        </Typography>
        <RiskBar route={route} />
        {!isTop && (
          <Typography variant="body2" sx={{ mt: 0.5 }}>
            {whyNotChosen(plan, route)}
          </Typography>
        )}
      </CardActionArea>
    </Card>
  )
}

/** Miles at each risk level, as one bar, plus words for screen readers and colour blindness. */
function RiskBar({ route }: { route: PlannedRoute }) {
  const risky = RISK_LEVELS.filter((level) => level !== 'low' && route.miles_by_level[level] > 0)
  const summary =
    risky.length === 0
      ? 'Low risk all the way'
      : risky.map((level) => `${formatMiles(route.miles_by_level[level])} ${RISK_LABEL[level]}`).join(', ')
  return (
    <Box sx={{ mt: 1 }}>
      <Box sx={{ display: 'flex', height: 8, borderRadius: 1, overflow: 'hidden' }} aria-hidden>
        {RISK_LEVELS.map((level) => (
          <Box key={level} sx={{ flexGrow: route.miles_by_level[level], bgcolor: RISK_COLOR[level] }} />
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary">
        {summary}
      </Typography>
    </Box>
  )
}
