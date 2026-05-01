import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";

type Member = { id: string; role: "ADMIN" | "MEMBER"; user: { id: string; email: string; name: string } };
type Project = { id: string; name: string; description: string | null; members: Member[] };

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";
  dueDate: string | null;
  createdBy: { id: string; email: string; name: string };
  assignedTo: { id: string; email: string; name: string } | null;
};

export function ProjectPage() {
  const { projectId } = useParams();
  const auth = useAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myRole = useMemo(() => {
    if (!project || !auth.user) return null;
    return project.members.find((m) => m.user.id === auth.user!.id)?.role ?? null;
  }, [project, auth.user]);

  async function refresh() {
    if (!projectId) return;
    setBusy(true);
    setError(null);
    try {
      const p = await apiFetch<{ project: Project }>(`/api/projects/${projectId}`, { token: auth.token ?? undefined });
      const t = await apiFetch<{ tasks: Task[] }>(`/api/projects/${projectId}/tasks`, { token: auth.token ?? undefined });
      setProject(p.project);
      setTasks(t.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load project");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"ADMIN" | "MEMBER">("MEMBER");

  async function onAddMember(e: FormEvent) {
    e.preventDefault();
    if (!projectId) return;
    setError(null);
    try {
      await apiFetch(`/api/projects/${projectId}/members`, {
        method: "POST",
        token: auth.token ?? undefined,
        body: JSON.stringify({ email: memberEmail, role: memberRole })
      });
      setMemberEmail("");
      setMemberRole("MEMBER");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member");
    }
  }

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedToId, setAssignedToId] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");

  async function onCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!projectId) return;
    setError(null);
    try {
      await apiFetch(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        token: auth.token ?? undefined,
        body: JSON.stringify({
          title,
          description: description || undefined,
          assignedToId: assignedToId || undefined,
          dueDate: dueDate ? new Date(dueDate).toISOString() : undefined
        })
      });
      setTitle("");
      setDescription("");
      setAssignedToId("");
      setDueDate("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    }
  }

  async function updateTask(taskId: string, patch: Partial<{ status: Task["status"]; assignedToId: string | null }>) {
    if (!projectId) return;
    setError(null);
    try {
      await apiFetch(`/api/projects/${projectId}/tasks/${taskId}`, {
        method: "PATCH",
        token: auth.token ?? undefined,
        body: JSON.stringify(patch)
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task");
    }
  }

  if (!projectId) return <div className="card error">Missing projectId</div>;

  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <h2>{project?.name ?? "Project"}</h2>
          <p className="muted">{project?.description ?? "No description"}</p>
        </div>
        <Link className="btn" to="/projects">
          Back
        </Link>
      </div>

      {busy ? <div className="card">Loading...</div> : null}
      {error ? <div className="card error">{error}</div> : null}

      {project ? (
        <div className="grid2">
          <div className="card">
            <h3>Team</h3>
            <p className="muted">Role: {myRole ?? "—"}</p>
            <ul className="list">
              {project.members.map((m) => (
                <li key={m.id} className="listRow">
                  <div className="row spread">
                    <div>
                      <strong>{m.user.name}</strong>
                      <div className="muted">{m.user.email}</div>
                    </div>
                    <span className="pill">{m.role}</span>
                  </div>
                </li>
              ))}
            </ul>

            {myRole === "ADMIN" ? (
              <>
                <hr />
                <h4>Add member</h4>
                <form className="form" onSubmit={onAddMember}>
                  <label>
                    Email
                    <input value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} type="email" required />
                  </label>
                  <label>
                    Role
                    <select value={memberRole} onChange={(e) => setMemberRole(e.target.value as "ADMIN" | "MEMBER")}>
                      <option value="MEMBER">Member</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                  </label>
                  <button className="btn">Add</button>
                </form>
                <p className="muted" style={{ marginTop: 8 }}>
                  Note: users must already exist (signup first), then you can invite by email.
                </p>
              </>
            ) : null}
          </div>

          <div className="card">
            <h3>Create task</h3>
            <form className="form" onSubmit={onCreateTask}>
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} />
              </label>
              <label>
                Description
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
              </label>
              <label>
                Assign to
                <select value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}>
                  <option value="">Unassigned</option>
                  {project.members.map((m) => (
                    <option key={m.user.id} value={m.user.id}>
                      {m.user.name} ({m.role})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Due date (optional)
                <input value={dueDate} onChange={(e) => setDueDate(e.target.value)} type="datetime-local" />
              </label>
              <button className="btn btnPrimary">Create task</button>
            </form>
          </div>
        </div>
      ) : null}

      <div className="card">
        <h3>Tasks</h3>
        {tasks.length === 0 ? <p className="muted">No tasks yet.</p> : null}
        <ul className="list">
          {tasks.map((t) => (
            <li key={t.id} className="listRow">
              <div className="row spread" style={{ alignItems: "flex-start" }}>
                <div style={{ flex: 1 }}>
                  <div className="row">
                    <strong>{t.title}</strong>
                    <span className="pill">{t.status}</span>
                  </div>
                  <div className="muted">
                    Assigned: {t.assignedTo ? t.assignedTo.name : "—"} • Created by: {t.createdBy.name}
                    {t.dueDate ? ` • Due: ${new Date(t.dueDate).toLocaleString()}` : ""}
                  </div>
                  {t.description ? <div style={{ marginTop: 6 }}>{t.description}</div> : null}
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <select
                    value={t.status}
                    onChange={(e) => updateTask(t.id, { status: e.target.value as Task["status"] })}
                  >
                    <option value="TODO">TODO</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="BLOCKED">BLOCKED</option>
                    <option value="DONE">DONE</option>
                  </select>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

