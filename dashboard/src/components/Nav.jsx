import { NavLink } from 'react-router-dom'

const links = [
  { to: '/dashboard', label: 'Job Feed' },
  { to: '/deployments', label: 'Deployments' },
  { to: '/health', label: 'Health' },
]

export default function Nav() {
  return (
    <nav className="bg-gray-900 border-b border-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center h-14 gap-8">
        <span className="font-bold text-orange-400 tracking-tight text-sm">
          ⚡ Rift Cloud
        </span>
        <div className="flex gap-6">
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
      </div>
    </nav>
  )
}
