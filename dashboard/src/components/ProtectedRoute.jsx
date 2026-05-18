import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, ready } = useAuth()

  if (!ready) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf9f6]">
      <style>{`
        @keyframes logoRise {
          0%   { opacity: 0; transform: translateY(24px) scale(0.92); }
          60%  { opacity: 1; transform: translateY(-4px) scale(1.03); }
          100% { opacity: 1; transform: translateY(0px) scale(1); }
        }
        @keyframes textFade {
          0%   { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes barSlide {
          0%   { width: 0%; }
          100% { width: 100%; }
        }
        .logo-anim  { animation: logoRise 0.9s cubic-bezier(0.34,1.56,0.64,1) forwards; }
        .text-anim  { animation: textFade 0.6s ease forwards 0.7s; opacity: 0; }
        .bar-anim   { animation: barSlide 1.8s ease-in-out forwards 0.3s; }
      `}</style>

      <img
        src="/sav.png"
        alt="Savannah Cloud"
        className="logo-anim w-72 max-w-xs object-contain"
      />
      <p className="text-anim text-sm text-gray-400 tracking-widest uppercase mt-2">
        A Siohioma Group Company
      </p>
      <div className="mt-8 w-48 h-0.5 bg-gray-200 rounded-full overflow-hidden">
        <div className="bar-anim h-full bg-yellow-400 rounded-full" />
      </div>
    </div>
  )

  if (!user) return <Navigate to="/login" replace />
  return children
}
