import { useEffect, useRef, useState, type FormEvent } from 'react'

type PasswordResetPageProps = {
  onBackToSignIn: () => void
}

type PasswordResetTokens = {
  accessToken: string
  refreshToken: string
}

function getResetApiUrl() {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
  return apiBaseUrl
    ? `${apiBaseUrl.replace(/\/$/, '')}/reset-password`
    : '/api/reset-password'
}

function PasswordResetPage({ onBackToSignIn }: PasswordResetPageProps) {
  const [tokens, setTokens] = useState<PasswordResetTokens | null>(null)
  const [isCheckingLink, setIsCheckingLink] = useState(true)
  const [linkError, setLinkError] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isComplete, setIsComplete] = useState(false)
  const hasProcessedRecoveryLink = useRef(false)

  useEffect(() => {
    if (hasProcessedRecoveryLink.current) return
    hasProcessedRecoveryLink.current = true

    const params = new URLSearchParams(window.location.hash.slice(1))
    const accessToken = params.get('access_token')
    const refreshToken = params.get('refresh_token')
    const type = params.get('type')
    const authError = params.get('error')
    const errorCode = params.get('error_code')
    const errorDescription = params.get('error_description')

    if (window.location.hash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      )
    }

    if (errorCode) {
      setLinkError(`Supabase rejected the reset link (${errorCode}). It may be expired or already used.`)
    } else if (authError) {
      setLinkError(`Supabase returned "${authError}" while verifying the reset link.`)
    } else if (errorDescription) {
      setLinkError('Supabase could not verify this reset link. Request a new one.')
    } else if (type !== 'recovery') {
      const tokenStatus = [
        `access token: ${accessToken ? 'received' : 'missing'}`,
        `refresh token: ${refreshToken ? 'received' : 'missing'}`,
      ].join(', ')
      setLinkError(
        `Expected a recovery link, but received type "${type || 'missing'}" (${tokenStatus}).`,
      )
    } else if (!accessToken || !refreshToken) {
      const missingTokens = [
        !accessToken && 'access token',
        !refreshToken && 'refresh token',
      ].filter(Boolean).join(' and ')
      setLinkError(`The recovery link is missing its ${missingTokens}. Request a new one.`)
    } else {
      setTokens({ accessToken, refreshToken })
    }
    setIsCheckingLink(false)
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback('')

    if (password.length < 8) {
      setFeedback('Your password must be at least 8 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setFeedback('The passwords do not match.')
      return
    }
    if (!tokens) {
      setLinkError('This reset link is invalid or expired. Request a new one.')
      return
    }

    setIsSubmitting(true)
    try {
      const response = await fetch(getResetApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken,
          password,
        }),
      })
      const result = (await response.json()) as { message?: string; detail?: string }

      if (!response.ok) {
        throw new Error(result.detail || 'We could not update your password. Request a new reset link.')
      }

      setTokens(null)
      setPassword('')
      setConfirmPassword('')
      setIsComplete(true)
      setFeedback(result.message || 'Your password has been updated. You can now sign in.')
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="password-recovery-shell">
      <section className="password-recovery-card" aria-labelledby="password-reset-title">
        <a className="brand" href="/" aria-label="Repwise home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M5 11h4v10H5zM23 11h4v10h-4zM10 14h12v4H10z" fill="currentColor" />
              <path d="M3 13v6M29 13v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span>repwise</span>
        </a>

        {isCheckingLink ? (
          <p className="form-intro">Checking your reset link…</p>
        ) : isComplete ? (
          <>
            <h1 id="password-reset-title">Password updated.</h1>
            <p className="form-intro">{feedback}</p>
            <button className="submit-button" onClick={onBackToSignIn} type="button">
              Back to sign in <span aria-hidden="true">→</span>
            </button>
          </>
        ) : linkError ? (
          <>
            <h1 id="password-reset-title">We couldn’t verify the link.</h1>
            <p className="form-intro">{linkError}</p>
            <button className="submit-button" onClick={onBackToSignIn} type="button">
              Back to sign in <span aria-hidden="true">→</span>
            </button>
          </>
        ) : (
          <>
            <h1 id="password-reset-title">Choose a new password.</h1>
            <p className="form-intro">Use at least 8 characters for your new password.</p>
            <form className="signup-form" onSubmit={handleSubmit}>
              <label htmlFor="new-password">New password</label>
              <input
                autoComplete="new-password"
                id="new-password"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />

              <label htmlFor="confirm-new-password">Confirm new password</label>
              <input
                autoComplete="new-password"
                id="confirm-new-password"
                minLength={8}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                type="password"
                value={confirmPassword}
              />

              <button className="submit-button" disabled={isSubmitting} type="submit">
                {isSubmitting ? 'Updating password…' : 'Update password'}
                {!isSubmitting && <span aria-hidden="true">→</span>}
              </button>
              {feedback && <p className="form-feedback error" role="alert">{feedback}</p>}
            </form>
          </>
        )}

        {!isCheckingLink && !isComplete && (
          <p className="signin-note">
            <a href="#signin" onClick={(event) => {
              event.preventDefault()
              onBackToSignIn()
            }}>
              Back to sign in
            </a>
          </p>
        )}
      </section>
    </main>
  )
}

export default PasswordResetPage
