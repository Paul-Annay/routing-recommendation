import { useId, useState, type KeyboardEvent } from 'react'
import type { Place } from '../../api/client'
import { MIN_SEARCH_LENGTH, usePlaceSearch } from '../../api/queries'
import { cx } from '../cx'
import { useDebounced } from '../useDebounced'
import { FieldError } from './FieldError'
import { shortPlace } from './places'
import css from './SentenceForm.module.css'

const TYPING_PAUSE_MS = 300

interface PlaceFieldProps {
  label: string
  value: Place | null
  onChange: (place: Place) => void
  error?: string
}

/**
 * A sentence value that turns into a search box. ↑ and ↓ move through the places found, Enter picks
 * one, Escape keeps the old place.
 */
export function PlaceField({ label, value, onChange, error }: PlaceFieldProps) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const query = useDebounced(text, TYPING_PAUSE_MS)
  const search = usePlaceSearch(editing ? query : '')
  const id = useId()
  const errorId = `${id}-error`
  const listId = `${id}-list`

  const tooShort = text.trim().length < MIN_SEARCH_LENGTH
  const places = tooShort ? [] : (search.data ?? [])
  const activeIndex = Math.min(active, places.length - 1)
  const status = tooShort
    ? `Type at least ${MIN_SEARCH_LENGTH} characters`
    : search.isError
      ? search.error.message
      : search.isFetching && places.length === 0
        ? 'Searching…'
        : places.length === 0 && query === text
          ? 'No US place found'
          : null

  const choose = (place: Place | undefined) => {
    if (place) onChange(place)
    setEditing(false)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive(Math.min(Math.max(activeIndex + step, 0), places.length - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(places[Math.max(activeIndex, 0)])
    } else if (event.key === 'Escape') {
      event.stopPropagation()
      setEditing(false)
    }
  }

  if (!editing) {
    return (
      <span className={css.field}>
        <button
          type="button"
          className={cx(css.value, error && css.invalid)}
          aria-label={`${label}: ${value?.label ?? 'not chosen'}. Change`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onClick={() => {
            setText('')
            setActive(0)
            setEditing(true)
          }}
        >
          {value ? shortPlace(value.label) : 'Choose a place'}
        </button>
        <FieldError id={errorId} message={error} />
      </span>
    )
  }

  return (
    <span className={css.field}>
      <input
        autoFocus
        className={css.input}
        role="combobox"
        aria-label={label}
        aria-expanded={places.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        placeholder={value?.label ?? 'City or address'}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setEditing(false)}
      />
      <ul id={listId} role="listbox" aria-label={`${label} suggestions`} className={css.list}>
        {places.map((place, i) => (
          <li
            key={place.label}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === activeIndex}
            className={css.option}
            // Keep focus in the box, so the list doesn't close before the click lands.
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => setActive(i)}
            onClick={() => choose(place)}
          >
            {place.label}
          </li>
        ))}
        {status && (
          <li role="presentation" className={css.status} aria-live="polite">
            {status}
          </li>
        )}
      </ul>
    </span>
  )
}
