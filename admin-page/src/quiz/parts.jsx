import React, { useEffect, useRef, useState } from 'react'

export const NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// A labelled input, textarea or select with its hint or error underneath.
export function Field({ id, label, hint, error, as: Input = 'input', ...input }) {
  return (
    <div className="quiz-field">
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        className="studio-input"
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
  return <button type="button" className={`studio-btn studio-btn-${look} ${className}`} {...props} />
}

// Asks once more before doing something that cannot be undone.
export function ConfirmButton({ confirm, skip, onConfirm, children, ...props }) {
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
  return (
    <Button {...props} onClick={click} onBlur={() => setAsking(false)}>
      {asking ? confirm : children}
    </Button>
  )
}
