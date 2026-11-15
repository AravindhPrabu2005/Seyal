import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  Users,
  Building2,
  ChevronDown,
  Plus,
  Check,
  Sparkles,
  ArrowRight,
  Shield,
  Layers,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { sounds } from '../../utils/audio';

export const WorkspaceSwitcher = ({ className = '', collapsed = false }) => {
  const {
    workspaceType,
    teams,
    activeTeam,
    organizations,
    activeOrg,
    switchWorkspace,
    userPlan,
  } = useWorkspace();

  const { user } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectPersonal = () => {
    sounds.playClick();
    switchWorkspace('personal');
    setIsOpen(false);
    navigate('/dashboard');
  };

  const handleSelectTeam = (teamId) => {
    sounds.playClick();
    switchWorkspace('team', teamId);
    setIsOpen(false);
    navigate('/team/dashboard');
  };

  const handleSelectEnterprise = (orgId) => {
    sounds.playClick();
    switchWorkspace('enterprise', null, orgId);
    setIsOpen(false);
    navigate('/enterprise/dashboard');
  };

  const handleCreateTeam = () => {
    sounds.playClick();
    setIsOpen(false);
    navigate('/team/create');
  };

  const handleCreateOrg = () => {
    sounds.playClick();
    setIsOpen(false);
    navigate('/enterprise/setup');
  };

  // Determine current badge/label
  let activeLabel = 'Personal Space';
  let activeIcon = Lock;
  let activePill = 'Private';
  let activePillColor = 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400';

  if (workspaceType === 'team' && activeTeam) {
    activeLabel = activeTeam.name;
    activeIcon = Users;
    activePill = 'Team';
    activePillColor = 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60';
  } else if (workspaceType === 'enterprise' && activeOrg) {
    activeLabel = activeOrg.name;
    activeIcon = Building2;
    activePill = 'Enterprise';
    activePillColor = 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800/60';
  }

  const ActiveIconComp = activeIcon;

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Switcher Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center p-2 rounded-xl bg-slate-50 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800 hover:border-indigo-400 dark:hover:border-zinc-700 transition group select-none shadow-2xs ${
          collapsed ? 'w-10 h-10 mx-auto justify-center' : 'w-full justify-between gap-2'
        }`}
        title={`Current Workspace: ${activeLabel} (${activePill})`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <ActiveIconComp size={13} />
          </div>
          {!collapsed && (
            <div className="min-w-0 text-left">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {activeLabel}
              </p>
            </div>
          )}
        </div>

        {!collapsed && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase ${activePillColor}`}>
              {activePill}
            </span>
            <ChevronDown
              size={13}
              className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-indigo-600' : ''}`}
            />
          </div>
        )}
      </button>

      {/* Popover Dropdown Menu */}
      {isOpen && (
        <div className={`absolute top-full mt-2 z-50 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-2 shadow-2xl animate-fadeIn space-y-1.5 min-w-[240px] ${
          collapsed ? 'left-0' : 'left-0 right-0'
        }`}>
          {/* Section 1: Private Personal Workspace */}
          <div>
            <span className="text-[10px] font-extrabold text-slate-400 dark:text-zinc-500 uppercase tracking-wider px-2">
              Private Workspace
            </span>
            <div
              onClick={handleSelectPersonal}
              className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition mt-1 ${
                workspaceType === 'personal'
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/80 dark:border-indigo-800/60'
                  : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center gap-2">
                <Lock size={14} className="text-slate-500 dark:text-zinc-400 shrink-0" />
                <div>
                  <p className="font-semibold">Personal Space</p>
                  <p className="text-[10px] text-slate-400">Habits, focus, private notes</p>
                </div>
              </div>
              {workspaceType === 'personal' && <Check size={14} className="text-indigo-600" />}
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-zinc-800" />

          {/* Section 2: Team Workspaces */}
          <div>
            <div className="flex items-center justify-between px-2 pt-1">
              <span className="text-[10px] font-extrabold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                Team Workspaces ({teams.length})
              </span>
              {(userPlan === 'enterprise' || teams.length === 0) && (
                <button
                  type="button"
                  onClick={handleCreateTeam}
                  className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
                >
                  <Plus size={11} />
                  <span>New</span>
                </button>
              )}
            </div>

            <div className="space-y-0.5 mt-1">
              {teams.length === 0 ? (
                <div
                  onClick={handleCreateTeam}
                  className="p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 hover:border-indigo-500 text-center cursor-pointer transition text-xs text-indigo-600 dark:text-indigo-400 font-semibold"
                >
                  + Create Team Workspace
                </div>
              ) : (
                teams.map((team) => {
                  const isCurrent = workspaceType === 'team' && activeTeam?._id === team._id;
                  return (
                    <div
                      key={team._id}
                      onClick={() => handleSelectTeam(team._id)}
                      className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition ${
                        isCurrent
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/80 dark:border-indigo-800/60'
                          : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-sm shrink-0">{team.icon || '👥'}</span>
                        <div className="truncate">
                          <p className="font-semibold truncate">{team.name}</p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {team.members?.length || 1} members
                          </p>
                        </div>
                      </div>
                      {isCurrent && <Check size={14} className="text-indigo-600 shrink-0" />}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Section 3: Enterprise Organization Hub */}
          {(userPlan === 'enterprise' || organizations.length > 0) && (
            <>
              <div className="border-t border-slate-100 dark:border-zinc-800" />
              <div>
                <div className="flex items-center justify-between px-2 pt-1">
                  <span className="text-[10px] font-extrabold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">
                    Enterprise Control Center
                  </span>
                  {organizations.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCreateOrg}
                      className="text-[10px] font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-0.5"
                    >
                      <Plus size={11} />
                      <span>New</span>
                    </button>
                  )}
                </div>
                <div className="space-y-0.5 mt-1">
                  {organizations.length === 0 ? (
                    <div
                      onClick={handleCreateOrg}
                      className="p-2 rounded-xl border border-dashed border-purple-300 dark:border-purple-800 text-center cursor-pointer transition text-xs text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/30 font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Plus size={13} />
                      <span>Setup Organization Hub</span>
                    </div>
                  ) : (
                    organizations.map((org) => {
                      const isCurrent = workspaceType === 'enterprise' && activeOrg?._id === org._id;
                      return (
                        <div
                          key={org._id}
                          onClick={() => handleSelectEnterprise(org._id)}
                          className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition ${
                            isCurrent
                              ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold border border-purple-200/80 dark:border-purple-800/60'
                              : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="text-sm shrink-0">{org.icon || '🏢'}</span>
                            <div className="truncate">
                              <p className="font-semibold truncate">{org.name}</p>
                              <p className="text-[10px] text-slate-400 truncate">
                                Multi-team Governance
                              </p>
                            </div>
                          </div>
                          {isCurrent && <Check size={14} className="text-purple-600 shrink-0" />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}

          {/* Footer: Explore & Switch Plans */}
          <div className="border-t border-slate-100 dark:border-zinc-800 pt-1.5">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate('/pricing');
              }}
              className="w-full p-2 rounded-xl text-left flex items-center justify-between text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition font-bold"
            >
              <div className="flex items-center gap-1.5">
                <Sparkles size={13} />
                <span>Plans & Tiers ({userPlan})</span>
              </div>
              <ArrowRight size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
