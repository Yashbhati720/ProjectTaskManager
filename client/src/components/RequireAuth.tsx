import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";

export function RequireAuth() {
  const auth = useAuth();
  const loc = useLocation();
  if (!auth.user || !auth.token) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <Outlet />;
}

