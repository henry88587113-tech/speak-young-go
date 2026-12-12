import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { subscribe } from '@/api/localSession';

/**
 * AuthContext (Standalone)
 * Base44 인증 서버·리다이렉트 없이 이 브라우저의 데모 세션으로 동작한다.
 *   - 첫 렌더부터 현재 세션 사용자를 인증된 사용자로 인정한다 (무한 로딩 없음)
 *   - 데모 역할을 바꾸면 세션을 다시 읽어 화면을 갱신한다.
 *   - UserProfile.level 을 user.level 로 합쳐 게임 난이도·랭킹에 쓴다.
 */
const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings] = useState({ id: 'younggo-standalone', public_settings: {} });
  const [isTimedOut] = useState(false);
  const [sessionVersion, setSessionVersion] = useState(0);

  const checkUserAuth = useCallback(async () => {
    setIsLoadingAuth(true);
    try {
      const currentUser = await base44.auth.me();
      let merged = currentUser;
      if (currentUser?.id) {
        try {
          const profiles = await base44.entities.UserProfile.filter({ user_id: currentUser.id });
          const profile = profiles?.[0];
          merged = {
            ...currentUser,
            level: profile?.level ?? currentUser?.level ?? 1,
            primary_role: profile?.primary_role ?? currentUser?.primary_role ?? 'learner',
          };
        } catch (profileErr) {
          merged = { ...currentUser, level: currentUser?.level ?? 1 };
        }
      }
      setUser(merged);
      setIsAuthenticated(!!merged);
      setAuthError(null);
    } catch (error) {
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  }, []);

  const checkAppState = useCallback(async () => {
    await checkUserAuth();
  }, [checkUserAuth]);

  useEffect(() => {
    checkUserAuth();
  }, [checkUserAuth]);

  // 데모 역할 전환 → 세션 다시 읽기
  useEffect(() => {
    const unsubscribe = subscribe(() => {
      setSessionVersion((v) => v + 1);
      checkUserAuth();
    });
    return unsubscribe;
  }, [checkUserAuth]);

  const logout = () => {
    base44.auth.logout();
  };

  const navigateToLogin = () => {
    base44.auth.redirectToLogin();
  };

  const value = {
    user,
    setUser,
    isAuthenticated,
    isLoadingAuth,
    isLoadingPublicSettings,
    authError,
    appPublicSettings,
    authChecked,
    isTimedOut,
    sessionVersion,
    logout,
    navigateToLogin,
    checkUserAuth,
    checkAppState,
    retryAuth: checkAppState,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
