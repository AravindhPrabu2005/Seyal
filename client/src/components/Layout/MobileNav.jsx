import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  FileText,
  Flame,
  Menu,
} from 'lucide-react';

export const MobileNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const PRIMARY_NAV = [
    { path: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { path: '/todos', label: 'To-Do', icon: CheckSquare },
    { path: '/notes', label: 'Notes', icon: FileText },
    { path: '/habits', label: 'Habits', icon: Flame },
  ];

  const handleToggleSidebar = () => {
    window.dispatchEvent(new CustomEvent('seyal_toggle_mobile_sidebar'));
  };

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-2xl border-t border-slate-200/80 dark:border-zinc-800/80 px-2 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom,0.4rem))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.4)]"
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname.startsWith(item.path);

          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={(e) => {
                if (item.path === '/notes') {
                  e.preventDefault();
                  navigate('/notes');
                  window.dispatchEvent(new CustomEvent('seyal_reset_notes_home'));
                }
              }}
              className={`group flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-2xl transition-all duration-200 active:scale-95 ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
              }`}
            >
              <div
                className={`relative flex items-center justify-center w-12 h-7 rounded-full transition-all duration-200 ${
                  isActive
                    ? 'bg-indigo-100/90 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'group-hover:bg-slate-100 dark:group-hover:bg-zinc-900'
                }`}
              >
                <Icon size={19} strokeWidth={isActive ? 2.4 : 1.8} />
              </div>
              <span className={`text-[10px] mt-0.5 tracking-tight ${isActive ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </NavLink>
          );
        })}

        {/* 5th Action: Menu button that opens the full slide-over drawer sidebar */}
        <button
          type="button"
          onClick={handleToggleSidebar}
          aria-label="Open sidebar menu"
          className="group flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-2xl text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 active:scale-95 transition-all duration-200"
        >
          <div className="relative flex items-center justify-center w-12 h-7 rounded-full group-hover:bg-slate-100 dark:group-hover:bg-zinc-900 transition-all duration-200">
            <Menu size={19} strokeWidth={1.8} />
          </div>
          <span className="text-[10px] mt-0.5 tracking-tight font-medium">Menu</span>
        </button>
      </div>
    </nav>
  );
};
export default MobileNav;
