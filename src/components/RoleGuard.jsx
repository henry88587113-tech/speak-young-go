import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";

const ROLE_FALLBACK_PATH = {
  learner: "/dashboard",
  instructor: "/instructor",
  parent: "/parent",
  admin: "/admin",
};

export default function RoleGuard({ allowedRoles, children, fallbackPath }) {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!isAuthenticated || !user) {
      setLoading(false);
      return;
    }

    // User.role이 admin이면 즉시 admin 권한 부여 (이메일 기반 관리자)
    if (user.role === "admin") {
      setUserRole("admin");
      setLoading(false);
      return;
    }

    let cancelled = false;
    base44.entities.UserProfile
      .filter({ user_id: user.id })
      .then((profiles) => {
        if (cancelled) return;
        if (profiles.length > 0) {
          // UserProfile.primary_role이 "admin"이더라도
          // 시스템 User.role이 admin이 아니면 admin 권한 부여하지 않음
          const role = profiles[0].primary_role || "learner";
          setUserRole(role === "admin" ? "learner" : role);
        } else {
          setUserRole("learner");
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setUserRole("learner");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, isAuthenticated, isLoadingAuth]);

  if (isLoadingAuth || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    const redirect = fallbackPath || ROLE_FALLBACK_PATH[userRole] || "/";
    return <Navigate to={redirect} replace />;
  }

  return children;
}