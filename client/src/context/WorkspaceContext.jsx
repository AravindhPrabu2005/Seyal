import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';

const WorkspaceContext = createContext(null);

export const WorkspaceProvider = ({ children }) => {
  const { user, isAuthenticated, loading: authLoading } = useAuth();

  const [workspaceType, setWorkspaceType] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      if (path.startsWith('/team/')) return 'team';
      if (path.startsWith('/enterprise/')) return 'enterprise';
      const saved = localStorage.getItem('seyal_workspace_type');
      if (saved && (saved === 'team' || saved === 'enterprise' || saved === 'personal')) {
        return saved;
      }
    }
    return 'personal';
  });

  const [teams, setTeams] = useState(() => {
    try {
      const cached = localStorage.getItem('seyal_teams_cache');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [activeTeamId, setActiveTeamId] = useState(() => {
    return localStorage.getItem('seyal_active_team_id') || null;
  });

  const [organizations, setOrganizations] = useState(() => {
    try {
      const cached = localStorage.getItem('seyal_orgs_cache');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [activeOrgId, setActiveOrgId] = useState(() => {
    return localStorage.getItem('seyal_active_org_id') || null;
  });

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Sync workspaceType if current URL explicitly belongs to team or enterprise space
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      if (path.startsWith('/team/') && workspaceType !== 'team') {
        setWorkspaceType('team');
        localStorage.setItem('seyal_workspace_type', 'team');
      } else if (path.startsWith('/enterprise/') && workspaceType !== 'enterprise') {
        setWorkspaceType('enterprise');
        localStorage.setItem('seyal_workspace_type', 'enterprise');
      }
    }
  }, []);

  // Fetch teams & organizations when user is authenticated
  const refreshTeams = async () => {
    if (!isAuthenticated) return [];
    try {
      const res = await api.getTeams();
      const list = res.data || [];
      setTeams(list);
      try {
        localStorage.setItem('seyal_teams_cache', JSON.stringify(list));
      } catch (e) {}

      // If activeTeamId is not set or not in list, auto-select first team
      if (list.length > 0) {
        const savedTeamId = localStorage.getItem('seyal_active_team_id');
        if (savedTeamId && list.some((t) => t._id === savedTeamId)) {
          setActiveTeamId(savedTeamId);
        } else if (!activeTeamId || !list.some((t) => t._id === activeTeamId)) {
          setActiveTeamId(list[0]._id);
          localStorage.setItem('seyal_active_team_id', list[0]._id);
        }
      } else {
        setActiveTeamId(null);
        localStorage.removeItem('seyal_active_team_id');
      }
      return list;
    } catch (err) {
      console.warn('Failed to load teams:', err.message);
      return [];
    }
  };

  const refreshOrgs = async () => {
    if (!isAuthenticated) return [];
    try {
      const res = await api.getOrganizations();
      const list = res.data || [];
      setOrganizations(list);
      try {
        localStorage.setItem('seyal_orgs_cache', JSON.stringify(list));
      } catch (e) {}

      if (list.length > 0) {
        const savedOrgId = localStorage.getItem('seyal_active_org_id');
        if (savedOrgId && list.some((o) => o._id === savedOrgId)) {
          setActiveOrgId(savedOrgId);
        } else if (!activeOrgId || !list.some((o) => o._id === activeOrgId)) {
          setActiveOrgId(list[0]._id);
          localStorage.setItem('seyal_active_org_id', list[0]._id);
        }
      } else {
        setActiveOrgId(null);
        localStorage.removeItem('seyal_active_org_id');
      }
      return list;
    } catch (err) {
      console.warn('Failed to load organizations:', err.message);
      return [];
    }
  };

  useEffect(() => {
    // CRITICAL: Do NOT reset or wipe workspace state while auth check is in flight!
    if (authLoading) return;

    if (isAuthenticated) {
      setLoadingWorkspace(true);
      Promise.all([refreshTeams(), refreshOrgs()]).finally(() => {
        setLoadingWorkspace(false);
      });
    } else {
      setTeams([]);
      setOrganizations([]);
      setWorkspaceType('personal');
      try {
        localStorage.removeItem('seyal_teams_cache');
        localStorage.removeItem('seyal_orgs_cache');
        localStorage.removeItem('seyal_active_team_id');
        localStorage.removeItem('seyal_active_org_id');
        localStorage.removeItem('seyal_workspace_type');
      } catch (e) {}
    }
  }, [isAuthenticated, authLoading, user?.plan]);

  const activeTeam = teams.find((t) => t._id === activeTeamId) || (teams.length > 0 ? teams[0] : null);
  const activeOrg = organizations.find((o) => o._id === activeOrgId) || (organizations.length > 0 ? organizations[0] : null);

  const switchWorkspace = (type, teamId = null, orgId = null) => {
    setWorkspaceType(type);
    localStorage.setItem('seyal_workspace_type', type);

    if (teamId) {
      setActiveTeamId(teamId);
      localStorage.setItem('seyal_active_team_id', teamId);
    }
    if (orgId) {
      setActiveOrgId(orgId);
      localStorage.setItem('seyal_active_org_id', orgId);
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        workspaceType, // 'personal' | 'team' | 'enterprise'
        teams,
        activeTeam,
        activeTeamId,
        setActiveTeamId: (id) => {
          setActiveTeamId(id);
          localStorage.setItem('seyal_active_team_id', id);
        },
        organizations,
        activeOrg,
        activeOrgId,
        setActiveOrgId: (id) => {
          setActiveOrgId(id);
          localStorage.setItem('seyal_active_org_id', id);
        },
        switchWorkspace,
        refreshTeams,
        refreshOrgs,
        loadingWorkspace,
        userPlan: user?.plan || 'individual',
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};
