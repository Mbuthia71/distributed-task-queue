import { useState, FormEvent, CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import SCLogo from '../components/SCLogo'

type MascotState = 'idle' | 'excited' | 'email' | 'password' | 'error' | 'success'
type Tab = 'login' | 'signup'

// ─── colour constants ─────────────────────────────────────────────────────────
const SK  = '#C47B3A'   // skin
const SKD = '#A35E28'   // skin shadow
const HR  = '#160C04'   // hair / cap
const FR  = '#D4A847'   // glasses frame (gold)
const HD  = '#E89070'   // hoodie main
const HDS = '#C8604C'   // hoodie shadow
const ST  = '#F2EEE9'   // stripe
const EW  = '#F5F5F5'   // eye white
const EP  = '#160C04'   // eye pupil

// ─── CSS keyframes injected once ─────────────────────────────────────────────
const KF = `
@keyframes kf-float   { 0%,100%{transform:translateY(0) rotate(-1deg)} 50%{transform:translateY(-10px) rotate(1deg)} }
@keyframes kf-bounce  { 0%,100%{transform:translateY(0) scale(1)} 30%{transform:translateY(-18px) scale(1.07)} 65%{transform:translateY(-7px) scale(1.03)} }
@keyframes kf-lean    { 0%,100%{transform:rotate(-7deg) translateX(-6px)} 50%{transform:rotate(-9deg) translateX(-9px)} }
@keyframes kf-jump    { 0%,100%{transform:translateY(0) scale(1)} 35%{transform:translateY(-22px) scale(1.09)} 70%{transform:translateY(-8px) scale(1.04)} }
@keyframes kf-hands   { from{transform:translateY(90px);opacity:0} to{transform:translateY(0);opacity:1} }
@keyframes kf-peek    { 0%,100%{transform:translateY(0)} 50%{transform:translateY(14px)} }
`

// ─── Mascot component ─────────────────────────────────────────────────────────
function Mascot({ state, pwLen }: { state: MascotState; pwLen: number }) {
  const excited  = state === 'excited' || state === 'success'
  const error    = state === 'error'
  const password = state === 'password'
  const email    = state === 'email'

  // eye slit height — half-lidded by default (Huey look), wide when excited, nearly shut when error
  const eyeH = excited ? 22 : error ? 5 : 13

  // eyelid cover — % of eye height hidden by lid
  const lidPct = excited ? '8%' : error ? '0%' : '35%'

  // eyebrow rotation — angry V for error, raised left for email
  const browL = error ? -14 : email ? -10 : -4
  const browR = error ?  14 : 4

  // mouth: smile, frown (mild default), deeper frown for error
  const smiling = excited
  const frowning = error

  // head tilt for email curiosity
  const headRot = email ? -8 : 0

  // wrapper animation
  const wrapAnim =
    state === 'excited' ? 'kf-bounce 0.75s ease-in-out infinite' :
    state === 'success'  ? 'kf-jump   0.6s  ease-in-out 3' :
    state === 'email'    ? 'kf-lean   2.2s  ease-in-out infinite' :
    state === 'error'    ? 'none' :
    'kf-float 3.2s ease-in-out infinite'

  // peeking = hands drop slightly on every other keystroke
  const peekAnim = password && pwLen > 0 && pwLen % 2 === 1

  const s = (obj: Record<string, string | number>) => obj as CSSProperties

  return (
    <div className="flex items-end justify-center w-full" style={{ height: 290 }}>
      <style>{KF}</style>

      <div style={s({ position:'relative', width:188, height:290, animation: wrapAnim })}>

        {/* ── hoodie body ── */}
        <div style={s({
          position:'absolute', bottom:0, left:4, right:4, height:158,
          background: HD, borderRadius:'22px 22px 0 0', overflow:'hidden',
        })}>
          {/* left stripes */}
          <div style={s({ position:'absolute', left:6,  top:0, bottom:0, width:7, background:ST, opacity:.7 })} />
          <div style={s({ position:'absolute', left:17, top:0, bottom:0, width:7, background:ST, opacity:.7 })} />
          {/* right stripes */}
          <div style={s({ position:'absolute', right:6,  top:0, bottom:0, width:7, background:ST, opacity:.7 })} />
          <div style={s({ position:'absolute', right:17, top:0, bottom:0, width:7, background:ST, opacity:.7 })} />
          {/* kangaroo pocket */}
          <div style={s({ position:'absolute', bottom:12, left:'50%', transform:'translateX(-50%)', width:62, height:26, border:`2px solid ${HDS}`, borderRadius:7 })} />
          {/* drawstrings */}
          <div style={s({ position:'absolute', top:6, left:'42%', width:2, height:28, background:HDS, borderRadius:1 })} />
          <div style={s({ position:'absolute', top:6, right:'42%', width:2, height:28, background:HDS, borderRadius:1 })} />
        </div>

        {/* ── left arm ── */}
        <div style={s({ position:'absolute', bottom:46, left:-18, width:42, height:95, background:HD, borderRadius:'18px 8px 14px 18px', transform:'rotate(-7deg)' })}>
          <div style={s({ position:'absolute', left:3,  top:0, bottom:0, width:5, background:ST, opacity:.7, borderRadius:3 })} />
          <div style={s({ position:'absolute', left:12, top:0, bottom:0, width:5, background:ST, opacity:.7, borderRadius:3 })} />
        </div>
        {/* ── right arm ── */}
        <div style={s({ position:'absolute', bottom:46, right:-18, width:42, height:95, background:HD, borderRadius:'8px 18px 18px 14px', transform:'rotate(7deg)' })}>
          <div style={s({ position:'absolute', right:3,  top:0, bottom:0, width:5, background:ST, opacity:.7, borderRadius:3 })} />
          <div style={s({ position:'absolute', right:12, top:0, bottom:0, width:5, background:ST, opacity:.7, borderRadius:3 })} />
        </div>

        {/* ── neck ── */}
        <div style={s({ position:'absolute', bottom:138, left:'50%', transform:'translateX(-50%)', width:28, height:22, background:SK })} />

        {/* ── head ── */}
        <div style={s({
          position:'absolute', top:56, left:12, right:12, height:122,
          background:SK, borderRadius:'46% 46% 42% 42%',
          transform:`rotate(${headRot}deg)`, transformOrigin:'bottom center',
          transition:'transform .3s ease',
        })}>

          {/* ears */}
          <div style={s({ position:'absolute', left:-12, top:'40%', width:14, height:18, background:SK, borderRadius:'50%' })} />
          <div style={s({ position:'absolute', right:-12, top:'40%', width:14, height:18, background:SK, borderRadius:'50%' })} />
          {/* ear stud */}
          <div style={s({ position:'absolute', left:-7, top:'56%', width:5, height:5, background:FR, borderRadius:'50%' })} />

          {/* eyebrows */}
          <div style={s({ position:'absolute', top:30, left:10, width:32, height:4, background:HR, borderRadius:2, transform:`rotate(${browL}deg)`, transformOrigin:'right center', transition:'transform .25s ease' })} />
          <div style={s({ position:'absolute', top:30, right:10, width:32, height:4, background:HR, borderRadius:2, transform:`rotate(${browR}deg)`, transformOrigin:'left center', transition:'transform .25s ease' })} />

          {/* ─ glasses left lens ─ */}
          <div style={s({ position:'absolute', top:38, left:4, width:50, height:38, border:`3px solid ${FR}`, borderRadius:6, background:'rgba(212,168,71,.07)' })}>
            <div style={s({ position:'absolute', top:'50%', left:'50%', transform:'translate(-50%,-50%)', width:24, height:eyeH, background:EW, borderRadius:'50%', overflow:'hidden', transition:'height .25s ease' })}>
              <div style={s({ width:13, height:13, background:EP, borderRadius:'50%', margin:'2px auto 0' })} />
              <div style={s({ position:'absolute', top:0, left:0, right:0, height:lidPct, background:SK, borderRadius:'50% 50% 0 0', transition:'height .25s ease' })} />
            </div>
          </div>

          {/* glasses bridge */}
          <div style={s({ position:'absolute', top:57, left:'50%', transform:'translateX(-50%)', width:10, height:3, background:FR })} />

          {/* ─ glasses right lens ─ */}
          <div style={s({ position:'absolute', top:38, right:4, width:50, height:38, border:`3px solid ${FR}`, borderRadius:6, background:'rgba(212,168,71,.07)' })}>
            <div style={s({ position:'absolute', top:'50%', left:'50%', transform:'translate(-50%,-50%)', width:24, height:eyeH, background:EW, borderRadius:'50%', overflow:'hidden', transition:'height .25s ease' })}>
              <div style={s({ width:13, height:13, background:EP, borderRadius:'50%', margin:'2px auto 0' })} />
              <div style={s({ position:'absolute', top:0, left:0, right:0, height:lidPct, background:SK, borderRadius:'50% 50% 0 0', transition:'height .25s ease' })} />
            </div>
          </div>

          {/* glasses temples */}
          <div style={s({ position:'absolute', top:57, left:0, width:7, height:3, background:FR })} />
          <div style={s({ position:'absolute', top:57, right:0, width:7, height:3, background:FR })} />

          {/* nose */}
          <div style={s({ position:'absolute', top:80, left:'50%', transform:'translateX(-50%)', width:10, height:7, background:SKD, borderRadius:'2px 2px 6px 6px' })} />

          {/* mouth */}
          <div style={s({
            position:'absolute', bottom:18, left:'50%', transform:'translateX(-50%)',
            width: smiling ? 38 : 26,
            height: smiling ? 14 : frowning ? 10 : 7,
            borderLeft: `3px solid #6B3A1F`,
            borderRight:`3px solid #6B3A1F`,
            borderBottom: smiling ? `3px solid #6B3A1F` : 'none',
            borderTop:   !smiling ? `3px solid #6B3A1F` : 'none',
            borderRadius: smiling ? '0 0 22px 22px' : '22px 22px 0 0',
            transition:'all .3s ease',
          })} />

          {/* lens glare */}
          <div style={s({ position:'absolute', top:42, left:8,  width:9, height:4, background:'rgba(255,255,255,.35)', borderRadius:4 })} />
          <div style={s({ position:'absolute', top:42, right:8, width:9, height:4, background:'rgba(255,255,255,.35)', borderRadius:4 })} />

          {/* excited sparkles */}
          {excited && [[-14,14],[-8,4],[14,14],[8,4]].map(([x,y],i) => (
            <div key={i} style={s({ position:'absolute', top: y, left: `calc(50% + ${x}px)`, width:6, height:6, background:'#FDE293', borderRadius:'50%', opacity:.9 })} />
          ))}
        </div>

        {/* ── hair / afro / cap ── */}
        <div style={s({ position:'absolute', top:0, left:6, right:6, height:76, zIndex:2 })}>
          {/* afro mass */}
          <div style={s({ position:'absolute', top:20, left:4, right:4, height:52, background:HR, borderRadius:'50% 50% 0 0' })} />
          {/* afro puffs */}
          <div style={s({ position:'absolute', top:8,  left:0,  width:46, height:46, background:HR, borderRadius:'50%' })} />
          <div style={s({ position:'absolute', top:4,  left:'50%', transform:'translateX(-50%)', width:42, height:38, background:HR, borderRadius:'50%' })} />
          <div style={s({ position:'absolute', top:8,  right:0, width:46, height:46, background:HR, borderRadius:'50%' })} />
          <div style={s({ position:'absolute', top:28, left:-8, width:32, height:32, background:HR, borderRadius:'50%' })} />
          <div style={s({ position:'absolute', top:28, right:-8, width:32, height:32, background:HR, borderRadius:'50%' })} />
          {/* snapback cap */}
          <div style={s({ position:'absolute', top:10, left:-2, right:-2, height:48, background:HR, borderRadius:'40% 40% 0 0' })}>
            {/* adidas-style stacked bars */}
            <div style={s({ position:'absolute', top:14, left:'50%', transform:'translateX(-50%)', display:'flex', flexDirection:'column', alignItems:'center', gap:'3px' })}>
              {[20,14,8].map((w,i) => <div key={i} style={s({ width:w, height:3, background:ST, borderRadius:2, opacity:.75 })} />)}
            </div>
          </div>
          {/* brim */}
          <div style={s({ position:'absolute', bottom:4, left:-16, right:-16, height:13, background:HR, borderRadius:4 })} />
          {/* brim underside */}
          <div style={s({ position:'absolute', bottom:4, left:-16, right:-16, height:6, background:'#0D0604', borderRadius:'0 0 4px 4px' })} />
        </div>

        {/* ── hands (password state) ── */}
        {password && (
          <>
            {/* left hand */}
            <div style={s({
              position:'absolute', top:118, left:-8, width:70, height:52,
              background:SK, borderRadius:'10px 28px 10px 10px', zIndex:5,
              animation: peekAnim ? 'kf-peek .2s ease-in-out 2' : pwLen <= 1 ? 'kf-hands .35s cubic-bezier(.16,1,.3,1) forwards' : 'none',
            })}>
              {[0,1,2,3].map(f => (
                <div key={f} style={s({ position:'absolute', top: peekAnim ? -6 : -14, left:8+f*14, width:12, height: peekAnim ? 10 : 18, background:SK, borderRadius:'5px 5px 2px 2px', border:`1.5px solid ${SKD}`, transition:'height .15s ease, top .15s ease' })} />
              ))}
            </div>
            {/* right hand */}
            <div style={s({
              position:'absolute', top:118, right:-8, width:70, height:52,
              background:SK, borderRadius:'28px 10px 10px 10px', zIndex:5,
              animation: peekAnim ? 'kf-peek .2s ease-in-out 2' : pwLen <= 1 ? 'kf-hands .35s cubic-bezier(.16,1,.3,1) forwards' : 'none',
            })}>
              {[0,1,2,3].map(f => (
                <div key={f} style={s({ position:'absolute', top: peekAnim ? -6 : -14, right:8+f*14, width:12, height: peekAnim ? 10 : 18, background:SK, borderRadius:'5px 5px 2px 2px', border:`1.5px solid ${SKD}`, transition:'height .15s ease, top .15s ease' })} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

const fieldCls = "w-full bg-white rounded-xl border border-black/10 px-4 py-3 text-ink placeholder-ink-disabled text-sm font-medium focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent/40 transition"

export default function Login() {
  const [tab, setTab]         = useState<Tab>('login')
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [orgName, setOrgName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [mascot, setMascot]   = useState<MascotState>('idle')
  const [shake, setShake]     = useState(false)
  const { login }             = useAuth()
  const navigate              = useNavigate()

  function triggerError(msg: string) {
    setError(msg)
    setMascot('error')
    setShake(true)
    setTimeout(() => setShake(false), 500)
  }

  function switchTab(t: Tab) {
    setTab(t)
    setError('')
    setMascot(t === 'signup' ? 'excited' : 'idle')
    setTimeout(() => { if (t === 'signup') setMascot('idle') }, 1200)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMascot('idle')
    try {
      if (tab === 'login') {
        const res = await api.login(email, password)
        setMascot('success')
        login(res.token, res.user, res.org)
        navigate('/dashboard')
      } else {
        if (!orgName.trim()) { triggerError('Organization name is required'); setLoading(false); return }
        const res = await api.register(orgName.trim(), email, password)
        setMascot('success')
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
          <div className="flex items-center gap-2.5 mb-7">
            <SCLogo size={30} />
            <span className="text-ink font-black text-[13px] tracking-tight">Savannah Cloud</span>
          </div>

          <h1 className="text-ink text-4xl font-black leading-tight">Welcome</h1>
          <p className="text-ink-secondary text-lg font-bold mb-6">Ready to Dive in?</p>

          {/* Tabs */}
          <div className="flex gap-1 mb-5 bg-black/10 rounded-full p-1 w-fit">
            {(['login', 'signup'] as Tab[]).map(t => (
              <button key={t} onClick={() => switchTab(t)}
                className={`px-5 py-1.5 rounded-full text-sm font-bold transition-all ${
                  tab === t ? 'bg-white text-ink shadow-sm' : 'text-ink/50 hover:text-ink'
                }`}
              >{t === 'login' ? 'Login' : 'Sign Up'}</button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className={`space-y-3 ${shake ? 'animate-shake' : ''}`}>
            {tab === 'signup' && (
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-ink/60 mb-1.5">Organization Name</label>
                <input type="text" value={orgName}
                  onChange={e => setOrgName(e.target.value)}
                  onFocus={() => { setError(''); setMascot('email') }}
                  onBlur={() => { if (mascot === 'email') setMascot('idle') }}
                  required placeholder="My Company" className={fieldCls} />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-ink/60 mb-1.5">Email</label>
              <input type="email" value={email}
                onChange={e => setEmail(e.target.value)}
                onFocus={() => { setError(''); setMascot('email') }}
                onBlur={() => { if (mascot === 'email') setMascot('idle') }}
                required autoFocus placeholder="you@example.com" className={fieldCls} />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-ink/60 mb-1.5">Password</label>
              <input type="password" value={password}
                onChange={e => setPassword(e.target.value)}
                onFocus={() => { setError(''); setMascot('password') }}
                onBlur={() => setMascot('idle')}
                required placeholder="••••••••" className={fieldCls} />
              {tab === 'login' && (
                <div className="text-right mt-1.5">
                  <a href="#" className="text-[11px] font-semibold text-accent hover:underline">forgot password?</a>
                </div>
              )}
            </div>

            <button type="submit" disabled={loading}
              className="w-full mt-1 py-3.5 rounded-xl bg-accent hover:bg-accent-light active:scale-95 text-white font-bold text-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
            >
              {loading
                ? (tab === 'login' ? 'Signing in…' : 'Creating account…')
                : (tab === 'login' ? 'Login' : 'Create Account')}
            </button>

            {error && <p className="text-center text-[#e76f51] text-xs font-bold pt-0.5">{error}</p>}
          </form>
        </div>

        {/* ── Right: mascot ── */}
        <div className="hidden sm:flex w-56 flex-col justify-end flex-shrink-0 overflow-hidden pb-2"
          style={{ background: '#f5c518' }}
        >
          <Mascot state={mascot} pwLen={password.length} />
        </div>
      </div>
    </div>
  )
}
