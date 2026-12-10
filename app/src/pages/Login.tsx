import { useState, type FormEvent } from 'react'
import { BRAND } from '../brand'
import { ApiError } from '../api/client'
import { login } from '../api/session'

/** Sign-in page (the reference login screen is not captured yet: BACKEND_TASKS B2.3 [~]). */
export default function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await login(email, password); onDone() } catch (err) {
      setError(err instanceof ApiError ? (err.fields.email ?? err.message) : 'Something went wrong. Please try again.')
    } finally { setBusy(false) }
  }
  const field = 'mt-[5px] h-[34px] w-full rounded-[1px] border border-[#e5e6e7] bg-white px-[12px] text-[14px] text-body outline-none focus:border-primary'
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#132d29] px-4">
      <form onSubmit={submit} className="w-full max-w-[380px] rounded-[4px] bg-white px-[30px] pt-[28px] pb-[30px] shadow-[0_2px_10px_rgba(0,0,0,0.25)]">
        <div className="mb-[22px] text-center text-[26px] leading-[30px] font-semibold tracking-[-0.2px] text-heading">
          {BRAND.name.toLowerCase()}<span className="text-avatar">•</span>
        </div>
        <h1 className="mb-[18px] text-[20px] leading-[22px] text-primary">Sign in to {BRAND.location}</h1>
        {error && <div role="alert" className="mb-[14px] rounded-[3px] border border-[#ebccd1] bg-[#f2dede] px-[12px] py-[8px] text-[14px] text-[#a94442]">{error}</div>}
        <label className="block text-[14px] font-bold text-heading">Email
          <input type="email" autoComplete="username" required autoFocus value={email} onChange={e => setEmail(e.target.value)} className={field} />
        </label>
        <label className="mt-[14px] block text-[14px] font-bold text-heading">Password
          <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className={field} />
        </label>
        <button type="submit" disabled={busy} className="mt-[22px] h-[36px] w-full cursor-pointer rounded-[3px] border border-primary bg-primary text-[14px] text-white hover:bg-primary-hover disabled:opacity-60">
          {busy ? 'Signing in…' : 'Sign In'}
        </button>
      </form>
    </div>
  )
}
