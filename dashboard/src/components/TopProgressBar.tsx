import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

// A slim gradient progress bar that animates on every route change to give the
// app a premium, "something is happening" feel.
export default function TopProgressBar() {
  const { pathname } = useLocation()
  const [progress, setProgress] = useState(0)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setVisible(true)
    setProgress(12)
    const t1 = setTimeout(() => setProgress(64), 80)
    const t2 = setTimeout(() => setProgress(88), 220)
    const t3 = setTimeout(() => setProgress(100), 420)
    const t4 = setTimeout(() => setVisible(false), 680)
    const t5 = setTimeout(() => setProgress(0), 720)
    return () => { [t1, t2, t3, t4, t5].forEach(clearTimeout) }
  }, [pathname])

  return (
    <div className="fixed top-0 left-0 right-0 z-[200] h-[3px] pointer-events-none">
      <div
        className="h-full bg-gradient-to-r from-accent via-orange-400 to-primary-500 transition-all duration-300 ease-out shadow-[0_0_10px_rgba(255,107,53,0.6)]"
        style={{
          width: `${progress}%`,
          opacity: visible ? 1 : 0,
        }}
      />
    </div>
  )
}
