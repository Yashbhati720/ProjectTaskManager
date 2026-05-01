import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";

type Project = {
  id: string;
  name: string;
  description: string | null;
  members: Array<{ id: string; role: "ADMIN" | "MEMBER"; user: { id: string; email: string; name: string } }>;
};

export function ProjectsPage() {
  const auth = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ projects: Project[] }>("/api/projects", { token: auth.token ?? undefined });
      setProjects(res.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load projects");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch<{ project: Project }>("/api/projects", {
        method: "POST",
        token: auth.token ?? undefined,
        body: JSON.stringify({ name, description: description || undefined })
      });
      setName("");
      setDescription("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    }
  }

  return (
    <div className="stack">
      <div>
        <h2>Projects</h2>
        <p className="muted">Create a project, then add members and tasks.</p>
      </div>

      <div className="grid2">
        <div className="card">
          <h3>Create project</h3>
          <form className="form" onSubmit={onCreate}>
            <label>
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
            </label>
            <label>
              Description (optional)
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
            </label>
            {error ? <div className="error">{error}</div> : null}
            <button className="btn btnPrimary">Create</button>
          </form>
        </div>

        <div className="card">
          <h3>Your projects</h3>
          {busy ? <p className="muted">Loading...</p> : null}
          {!busy && projects.length === 0 ? <p className="muted">No projects yet.</p> : null}
          <ul className="list">
            {projects.map((p) => (
              <li key={p.id} className="listRow">
                <div className="row spread">
                  <div>
                    <strong>{p.name}</strong>
                    <div className="muted">
                      {p.description ?? "No description"} • {p.members.length} member(s)
                    </div>
                  </div>
                  <Link className="btn" to={`/projects/${p.id}`}>
                    Open
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

