import React from 'react';

export const LogoIcon = ({ size = 36, className = '' }) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center shrink-0 select-none transition-transform hover:scale-105 ${className}`}
    >
      <img
        src="/logo.png"
        alt="Seyal Logo"
        className="w-full h-full object-contain select-none"
        loading="eager"
      />
    </div>
  );
};

export const Logo = ({
  size = 36,
  showText = true,
  subtitle,
  badge,
  badgeColor,
  className = '',
  textClassName = '',
}) => {
  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <LogoIcon size={size} />

      {showText && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 leading-tight">
            <span
              className={`font-black tracking-tight text-slate-900 dark:text-white ${textClassName || 'text-lg'}`}
            >
              Seyal
            </span>
            {badge && (
              <span
                className={`px-1.5 py-0.2 text-[10px] font-extrabold rounded-md uppercase border ${
                  badgeColor ||
                  'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/40'
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium leading-tight mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default Logo;
