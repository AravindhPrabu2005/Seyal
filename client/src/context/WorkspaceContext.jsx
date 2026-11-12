import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';

const WorkspaceContext = createContext(null);

export const WorkspaceProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();

  const [workspaceType, setWorkspaceType] = useState(() => {
    return localStorage.getItem('seyal_workspace_type') || 'personal';
  });

  const [teams, setTeams] = useState([]);
  const [activeTeamId, setActiveTeamId] = useState(() => {
    return localStorage.getItem('seyal_active_team_id') || null;
  });

  const [organizations, setOrganizations] = useState([]);
  const [activeOrgId, setActiveOrgId] = useState(() => {
    return localStorage.getItem('seyal_active_org_id') || null;
  });

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Fetch teams & organizations when user is authenticated
  const refreshTeams = async () => {
    if (!isAuthenticated) return [];
    try {
      const res = await api.getTeams();
      const list = res.data || [];
      setTeams(list);

      // If activeTeamId is not set or not in list, auto-select first team
      if (list.length > 0) {
        if (!activeTeamId || !list.some((t) => t._id === activeTeamId)) {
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

      if (list.length > 0) {
        if (!activeOrgId || !list.some((o) => o._id === activeOrgId)) {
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
    if (isAuthenticated) {
      setLoadingWorkspace(true);
      Promise.all([refreshTeams(), refreshOrgs()]).finally(() => {
        setLoadingWorkspace(false);
      });
    } else {
      setTeams([]);
      setOrganizations([]);
      setWorkspaceType('personal');
    }
  }, [isAuthenticated, user?.plan]);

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
