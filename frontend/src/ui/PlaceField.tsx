import { useEffect, useState } from 'react'
import Autocomplete from '@mui/material/Autocomplete'
import TextField from '@mui/material/TextField'
import type { Place } from '../api/client'
import { MIN_SEARCH_LENGTH, usePlaceSearch } from '../api/queries'

const TYPING_PAUSE_MS = 300

interface PlaceFieldProps {
  label: string
  value: Place | null
  onChange: (place: Place | null) => void
  error?: string
}

export function PlaceField({ label, value, onChange, error }: PlaceFieldProps) {
  const [text, setText] = useState(value?.label ?? '')
  const query = useDebounced(text, TYPING_PAUSE_MS)
  const search = usePlaceSearch(query === value?.label ? '' : query)
  const found = search.data ?? []
  // MUI needs the chosen place among the options, but only while its name is still in the box.
  const showValue = value && text === value.label && !found.some((p) => p.label === value.label)
  const options = showValue ? [value, ...found] : found

  return (
    <Autocomplete
      options={options}
      value={value}
      inputValue={text}
      onInputChange={(_, next) => setText(next)}
      onChange={(_, place) => onChange(place)}
      getOptionLabel={(place) => place.label}
      isOptionEqualToValue={(a, b) => a.label === b.label}
      filterOptions={(all) => all}
      loading={search.isFetching}
      noOptionsText={
        text.trim().length < MIN_SEARCH_LENGTH
          ? `Type at least ${MIN_SEARCH_LENGTH} characters`
          : search.isError
            ? search.error.message
            : 'No US place found'
      }
      renderInput={(params) => (
        <TextField {...params} label={label} error={Boolean(error)} helperText={error} />
      )}
    />
  )
}

function useDebounced<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return settled
}
