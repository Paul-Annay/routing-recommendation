import css from './SentenceForm.module.css'

/** A field's message, shown under its sentence value. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <span id={id} role="alert" className={css.error}>
      {message}
    </span>
  )
}
