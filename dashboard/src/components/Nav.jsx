import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const links = [
  { to: '/dashboard',    label: 'Job Feed' },
  { to: '/templates',    label: 'Templates' },
  { to: '/usage',        label: 'Usage' },
  { to: '/team',         label: 'Team' },
  { to: '/integrations', label: 'Integrations' },
  { to: '/api-keys',     label: 'API Keys' },
  { to: '/health',       label: 'Health' },
]

export default function Nav() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <nav className="bg-gray-900 border-b border-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center h-14 gap-8">
        <div className="flex items-center gap-2 shrink-0">
          <img src="/fav.png" alt="Savannah Cloud" className="w-7 h-7 object-contain" />
          <span className="font-bold text-white tracking-tight text-sm">Savannah Cloud</span>
        </div>
        <div className="flex gap-6 flex-1">
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive ? 'text-white' : 'text-gray-400 hover:text-gray-200'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>
        {user && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 hidden sm:block">{user.email}</span>
            <button
              onClick={handleLogout}
              className="text-xs text-gray-500 hover:text-gray-200 border border-gray-700 hover:border-gray-500 px-3 py-1 rounded-md transition-colors"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </nav>
  )
}
