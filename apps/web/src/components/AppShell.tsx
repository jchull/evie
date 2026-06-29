import { Outlet, NavLink } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../store/index.js';
import { useLogoutMutation } from '../store/authApi.js';

const navItems = [
  { to: '/', label: 'Dashboard', exact: true },
  { to: '/vehicles', label: 'Vehicles', exact: false },
  { to: '/trips', label: 'Trips', exact: false },
  { to: '/charging', label: 'Charging', exact: false },
  { to: '/powerwall', label: 'Powerwall', exact: false },
  { to: '/settings', label: 'Settings', exact: false },
];

export function AppShell() {
  const user = useSelector((state: RootState) => state.auth.user);
  const [logout] = useLogoutMutation();

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <nav className="flex w-56 flex-col border-r border-gray-200 bg-white px-3 py-6">
        <div className="mb-8 px-3">
          <span className="text-xl font-bold text-brand-600">⚡ Evie</span>
        </div>

        <ul className="flex flex-col gap-1">
          {navItems.map(({ to, label, exact }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={exact}
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="mt-auto border-t border-gray-100 pt-4">
          <p className="px-3 text-xs text-gray-500 truncate">{user?.email}</p>
          <button
            onClick={() => logout()}
            className="mt-2 block w-full rounded-lg px-3 py-2 text-left text-sm text-gray-600 hover:bg-gray-100"
          >
            Sign out
          </button>
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
