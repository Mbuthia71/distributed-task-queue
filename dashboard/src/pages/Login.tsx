import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import SCLogo from '../components/SCLogo'

type MascotExpression = 'default' | 'frustrated'
type Tab = 'login' | 'signup'

function Mascot({ expression }: { expression: MascotExpression }) {
  const x = expression === 'frustrated'
  return (
    <svg viewBox="0 0 200 300" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full max-w-[210px]">
      {/* Body — yellow sweater */}
      <rect x="44" y="172" width="112" height="128" rx="22" fill="#FBBF24" />
      <path d="M 84 172 L 100 190 L 116 172" fill="none" stroke="#F59E0B" strokeWidth="3" strokeLinejoin="round" />
      <rect x="44" y="278" width="112" height="22" rx="11" fill="#F59E0B" />
      {/* Left arm */}
      <path d="M 54 188 Q 26 202 22 234 Q 20 254 34 268" fill="#FFDAB3" />
      <path d="M 54 188 Q 26 202 22 234 Q 20 254 34 268" fill="none" stroke="#EEC89A" strokeWidth="1.5" />
      {/* Right arm */}
      <path d="M 146 188 Q 174 202 178 234 Q 180 254 166 268" fill="#FFDAB3" />
      <path d="M 146 188 Q 174 202 178 234 Q 180 254 166 268" fill="none" stroke="#EEC89A" strokeWidth="1.5" />
      {/* Book in left hand */}
      <g transform="translate(12, 212) rotate(-8, 36, 42)">
        <rect width="54" height="72" rx="5" fill="#2D6A4F" />
        <rect width="9" height="72" rx="4" fill="#1A4030" />
        <line x1="16" y1="16" x2="44" y2="16" stroke="#74C69D" strokeWidth="2.5" opacity="0.65" />
        <line x1="16" y1="25" x2="41" y2="25" stroke="#74C69D" strokeWidth="2.5" opacity="0.65" />
        <line x1="16" y1="34" x2="43" y2="34" stroke="#74C69D" strokeWidth="2.5" opacity="0.65" />
        <line x1="16" y1="43" x2="38" y2="43" stroke="#74C69D" strokeWidth="2.5" opacity="0.65" />
      </g>
      {/* Neck */}
      <rect x="83" y="155" width="34" height="24" rx="10" fill="#FFDAB3" />
      {/* Head — rendered twice so hair sides sit behind */}
      <ellipse cx="100" cy="90" rx="66" ry="70" fill="#FFDAB3" />
      {/* Hair back dome */}
      <ellipse cx="100" cy="36" rx="66" ry="44" fill="#3D2314" />
      {/* Hair sides */}
      <ellipse cx="36" cy="92" rx="20" ry="48" fill="#3D2314" />
      <ellipse cx="164" cy="92" rx="20" ry="48" fill="#3D2314" />
      {/* Head face layer (covers hair sides on face area) */}
      <ellipse cx="100" cy="90" rx="64" ry="68" fill="#FFDAB3" />
      {/* Bangs */}
      <path d="M 40 62 Q 46 16 100 13 Q 154 16 160 62 Q 150 42 132 49 Q 116 53 100 51 Q 84 53 68 49 Q 50 42 40 62 Z" fill="#3D2314" />
      {/* Ears */}
      <ellipse cx="36" cy="94" rx="11" ry="14" fill="#FFDAB3" />
      <ellipse cx="164" cy="94" rx="11" ry="14" fill="#FFDAB3" />
      {/* Glasses — light blue tint lenses */}
      <rect x="42" y="70" width="47" height="38" rx="12" fill="rgba(186,230,253,0.28)" stroke="#2D1B0E" strokeWidth="3" />
      <rect x="111" y="70" width="47" height="38" rx="12" fill="rgba(186,230,253,0.28)" stroke="#2D1B0E" strokeWidth="3" />
      {/* Bridge */}
      <path d="M 89 89 Q 100 95 111 89" stroke="#2D1B0E" strokeWidth="2.5" fill="none" />
      {/* Temples */}
      <line x1="42" y1="89" x2="36" y2="92" stroke="#2D1B0E" strokeWidth="2.5" />
      <line x1="158" y1="89" x2="164" y2="92" stroke="#2D1B0E" strokeWidth="2.5" />
      {/* Eyes */}
      {!x ? (
        <>
          <circle cx="65" cy="89" r="13" fill="#2D1B0E" />
          <circle cx="70" cy="84" r="5" fill="white" />
          <circle cx="72" cy="82" r="2.5" fill="white" />
          <circle cx="135" cy="89" r="13" fill="#2D1B0E" />
          <circle cx="140" cy="84" r="5" fill="white" />
          <circle cx="142" cy="82" r="2.5" fill="white" />
        </>
      ) : (
        <>
          {/* X eyes — fit inside lens frames (42–89 and 111–158, y 70–108) */}
          <line x1="49" y1="74" x2="82" y2="104" stroke="#2D1B0E" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="82" y1="74" x2="49" y2="104" stroke="#2D1B0E" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="118" y1="74" x2="151" y2="104" stroke="#2D1B0E" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="151" y1="74" x2="118" y2="104" stroke="#2D1B0E" strokeWidth="4.5" strokeLinecap="round" />
          {/* Stress squiggles top-right of head */}
          <path d="M 172 30 Q 177 22 172 15 Q 167 8 172 2" stroke="#93C5FD" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M 180 36 Q 185 28 180 21" stroke="#93C5FD" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {/* Blush */}
      <ellipse cx="50" cy="110" rx="15" ry="10" fill="#FFB4A2" opacity="0.55" />
      <ellipse cx="150" cy="110" rx="15" ry="10" fill="#FFB4A2" opacity="0.55" />
      {/* Nose */}
      <path d="M 97 114 Q 100 119 103 114" fill="none" stroke="#D4956A" strokeWidth="2" strokeLinecap="round" />
      {/* Mouth */}
      {!x
        ? <path d="M 83 128 Q 100 145 117 128" fill="none" stroke="#2D1B0E" strokeWidth="2.5" strokeLinecap="round" />
        : <path d="M 87 134 Q 100 126 113 134" fill="none" stroke="#2D1B0E" strokeWidth="2.5" strokeLinecap="round" />
      }
    </svg>
  )
}

const fieldCls = "w-full bg-white rounded-xl border border-black/10 px-4 py-3 text-ink placeholder-ink-disabled text-sm font-medium focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent/40 transition"

export default function Login() {
  const [tab, setTab] = useState<Tab>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [orgName, setOrgName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [expression, setExpression] = useState<MascotExpression>('default')
  const [shake, setShake] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  function triggerError(msg: string) {
    setError(msg)
    setExpression('frustrated')
    setShake(true)
    setTimeout(() => setShake(false), 500)
  }

  function handleFocus() {
    if (error) { setError(''); setExpression('default') }
  }

  function switchTab(t: Tab) {
    setTab(t); setError(''); setExpression('default')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      if (tab === 'login') {
        const res = await api.login(email, password)
        login(res.token, res.user, res.org)
        navigate('/dashboard')
      } else {
        if (!orgName.trim()) { triggerError('Organization name is required'); setLoading(false); return }
        const res = await api.register(orgName.trim(), email, password)
        login(res.token, res.user, res.org)
        navigate('/dashboard')
      }
    } catch (err) {
      triggerError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex animate-scale-in"
        style={{ background: '#fde293', border: '2.5px solid #e8c84a' }}
      >
        {/* ── Left: form ── */}
        <div className="flex-1 px-9 py-9 min-w-0">
          {/* Logo row */}
          <div className="flex items-center gap-2.5 mb-7">
            <SCLogo size={30} />
            <span className="text-ink font-black text-[13px] tracking-tight">Savannah Cloud</span>
          </div>

          <h1 className="text-ink text-4xl font-black leading-tight">Welcome</h1>
          <p className="text-ink-secondary text-lg font-bold mb-6">Ready to Dive in?</p>

          {/* Tab switcher */}
          <div className="flex gap-1 mb-5 bg-black/10 rounded-full p-1 w-fit">
            {(['login', 'signup'] as Tab[]).map(t => (
              <button
                key={t}
                onClick={() => switchTab(t)}
                className={`px-5 py-1.5 rounded-full text-sm font-bold transition-all capitalize ${
                  tab === t ? 'bg-white text-ink shadow-sm' : 'text-ink/50 hover:text-ink'
                }`}
              >{t === 'login' ? 'Login' : 'Sign Up'}</button>
            ))}
          </div>

          {/* Form */}
          <form
            onSubmit={handleSubmit}
            className={`space-y-3 ${shake ? 'animate-shake' : ''}`}
          >
            {tab === 'signup' && (
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-ink/60 mb-1.5">Organization Name</label>
                <input type="text" value={orgName} onChange={e => setOrgName(e.target.value)}
                  onFocus={handleFocus} required placeholder="My Company" className={fieldCls} />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-ink/60 mb-1.5">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                onFocus={handleFocus} required autoFocus placeholder="you@example.com" className={fieldCls} />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-ink/60 mb-1.5">Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                onFocus={handleFocus} required placeholder="••••••••" className={fieldCls} />
              {tab === 'login' && (
                <div className="text-right mt-1.5">
                  <a href="#" className="text-[11px] font-semibold text-accent hover:underline">forgot password?</a>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-1 py-3.5 rounded-xl bg-accent hover:bg-accent-light active:scale-95 text-white font-bold text-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
            >
              {loading
                ? (tab === 'login' ? 'Signing in…' : 'Creating account…')
                : (tab === 'login' ? 'Login' : 'Create Account')}
            </button>

            {error && (
              <p className="text-center text-[#e76f51] text-xs font-bold pt-0.5">
                {error}
              </p>
            )}
          </form>
        </div>

        {/* ── Right: mascot ── */}
        <div
          className="hidden sm:flex w-56 flex-col items-center justify-end flex-shrink-0 overflow-hidden"
          style={{ background: '#f5c518' }}
        >
          <Mascot expression={expression} />
        </div>
      </div>
    </div>
  )
}
