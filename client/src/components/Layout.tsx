import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";

export function Layout() {
  const auth = useAuth();
  const navigate = useNavigate();

  return (
    <div className="appShell">
      <header className="topbar">
        <Link to="/" className="brand">
          Project Tracker
        </Link>
        <nav className="nav">
          {auth.user ? (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/projects">Projects</NavLink>
            </>
          ) : null}
        </nav>
        <div className="right">
          {auth.user ? (
            <>
              <span className="muted">{auth.user.name}</span>
              <button
                className="btn"
                onClick={() => {
                  auth.logout();
                  navigate("/login");
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link className="btn" to="/login">
                Login
              </Link>
              <Link className="btn btnPrimary" to="/signup">
                Sign up
              </Link>
            </>
          )}
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}

