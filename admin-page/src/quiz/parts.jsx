import React, { useEffect, useRef, useState } from 'react'
import { CheckIcon } from '../icons'

export const NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
export { plural } from '../plural'

// A labelled input, textarea or select with its hint or error underneath.
export function Field({ id, label, hint, error, as: Input = 'input', className = '', wrapperClassName = '', ...input }) {
  return (
    <div className={`quiz-field ${wrapperClassName}`.trim()}>
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        className={`studio-input ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-help`}
        autoComplete="off"
        {...input}
      />
      <p id={`${id}-help`} className={'quiz-help' + (error ? ' is-error' : '')}>
        {error || hint}
      </p>
    </div>
  )
}

export function Button({ look = 'secondary', className = '', ...props }) {
  return <button type="button" className={`studio-btn studio-btn-${look} ${className}`.trim()} {...props} />
}

// Asks once more before doing something that cannot be undone, without changing button width.
export function ConfirmButton({ confirm, skip, onConfirm, children, look = 'secondary', ...props }) {
  const [asking, setAsking] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  function click() {
    clearTimeout(timer.current)
    if (skip || asking) {
      setAsking(false)
      onConfirm()
      return
    }
    setAsking(true)
    timer.current = setTimeout(() => setAsking(false), 5000)
  }
  const activeLook = asking && (look === 'quiet-danger' || /delete|remove|take off/i.test(confirm)) ? 'danger' : look
  return (
    <Button look={activeLook} {...props} onClick={click} onBlur={() => setAsking(false)}>
      <span className="btn-stable">
        <span className={asking ? 'is-ghost' : undefined} aria-hidden={asking || undefined}>{children}</span>
        {!skip && <span className={asking ? undefined : 'is-ghost'} aria-hidden={!asking || undefined}>{confirm}</span>}
      </span>
    </Button>
  )
}

export function Toast({ message, testId }) {
  return (
    <p className={'quiz-message' + (message ? ' is-shown' : '')} role="status" data-testid={testId}>
      {message && <CheckIcon />}
      <span>{message}</span>
    </p>
  )
}
