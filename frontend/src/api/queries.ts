import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchTripPlan, searchPlaces, type TripRequest } from './client'

/** Plans are never refetched on their own: the same request would give the same answer for a while. */
export function useTripPlan(trip: TripRequest | null) {
  return useQuery({
    queryKey: ['trip-plan', trip],
    queryFn: ({ signal }) => fetchTripPlan(trip!, signal),
    enabled: trip !== null,
    staleTime: 10 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  })
}

export const MIN_SEARCH_LENGTH = 3

export function usePlaceSearch(query: string) {
  const trimmed = query.trim()
  return useQuery({
    queryKey: ['places', trimmed.toLowerCase()],
    queryFn: ({ signal }) => searchPlaces(trimmed, signal),
    enabled: trimmed.length >= MIN_SEARCH_LENGTH,
    staleTime: Infinity,
    retry: false,
    placeholderData: keepPreviousData,
  })
}
