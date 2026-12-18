import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from '../cx'
import css from './Popover.module.css'

interface PopoverProps {
  open: boolean
  onClose: () => void
  /** The control that opens it. Focus returns here on Escape. */
  trigger: ReactNode
  label: string
  align?: 'start' | 'end'
  children: ReactNode
}

/** A small floating panel under its trigger. Escape or a click outside closes it. */
export function Popover({ open, onClose, trigger, label, align = 'start', children }: PopoverProps) {
  const anchorRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!anchorRef.current?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, onClose])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    onClose()
    anchorRef.current?.querySelector<HTMLElement>('button')?.focus()
  }

  return (
    <span ref={anchorRef} className={css.anchor} onKeyDown={onKeyDown}>
      {trigger}
      {open && (
        <div role="dialog" aria-label={label} className={cx(css.popover, align === 'end' && css.end)}>
          {children}
        </div>
      )}
    </span>
  )
}
