import type { ButtonHTMLAttributes } from 'react'
import { cx } from '../cx'
import css from './Button.module.css'

type Variant = 'primary' | 'secondary' | 'ghost' | 'icon'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
}

/** Buttons press down 1px and drop their shadow. Icon buttons need an aria-label. */
export function Button({ variant = 'primary', type = 'button', className, ...props }: ButtonProps) {
  return <button type={type} className={cx(css.button, css[variant], className)} {...props} />
}
