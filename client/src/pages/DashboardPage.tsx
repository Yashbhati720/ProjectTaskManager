import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";

type DashboardTask = {
  id: string;
  title: string;
  status: "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";
  dueDate: string | null;
  project: { id: string; name: string };
};

type DashboardResponse = {
  tasks: DashboardTask[];
  statusCounts: { total: number; overdue: number; byStatus: Record<string, number> };
};

export function DashboardPage() {
  const auth = useAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const overdueIds = useMemo(() => {
    if (!data) return new Set<string>();
    const now = Date.now();
    return new Set(
      data.tasks
        .filter((t) => t.dueDate && new Date(t.dueDate).getTime() < now && t.status !== "DONE")
        .map((t) => t.id)
    );
  }, [data]);

  useEffect(() => {
    let alive = true;
    (async () => {
      setBusy(true);
      setError(null);
      try {
        const res = await apiFetch<DashboardResponse>("/api/dashboard", { token: auth.token ?? undefined });
        if (alive) setData(res);
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : "Failed to load dashboard");
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [auth.token]);

  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <h2>Dashboard</h2>
          <p className="muted">Your assigned tasks across all projects.</p>
        </div>
        <Link className="btn" to="/projects">
          View projects
        </Link>
      </div>

      {busy ? <div className="card">Loading...</div> : null}
      {error ? <div className="card error">{error}</div> : null}

      {data ? (
        <>
          <div className="grid3">
            <div className="card">
              <div className="kpi">{data.statusCounts.total}</div>
              <div className="muted">Assigned tasks</div>
            </div>
            <div className="card">
              <div className="kpi">{data.statusCounts.byStatus["IN_PROGRESS"] ?? 0}</div>
              <div className="muted">In progress</div>
            </div>
            <div className="card">
              <div className="kpi">{data.statusCounts.overdue}</div>
              <div className="muted">Overdue</div>
            </div>
          </div>

          <div className="card">
            <h3>My tasks</h3>
            {data.tasks.length === 0 ? <p className="muted">No tasks assigned yet.</p> : null}
            <ul className="list">
              {data.tasks.map((t) => (
                <li key={t.id} className="listRow">
                  <div>
                    <div className="row">
                      <strong>{t.title}</strong>
                      <span className="pill">{t.status}</span>
                      {overdueIds.has(t.id) ? <span className="pill pillDanger">OVERDUE</span> : null}
                    </div>
                    <div className="muted">
                      Project: <Link to={`/projects/${t.project.id}`}>{t.project.name}</Link>
                      {t.dueDate ? ` • Due: ${new Date(t.dueDate).toLocaleString()}` : ""}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}

