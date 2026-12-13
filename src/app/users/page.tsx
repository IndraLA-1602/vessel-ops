"use client";

import { apiFetch } from "@/lib/client-auth";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import AppShell, { useAppContext } from "@/components/AppShell";
import { UserRecord, UserRole } from "@/lib/types";

function UsersContent() {
  const { isAdmin, user: currentUser } = useAppContext();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [form, setForm] = useState({
    username: "",
    full_name: "",
    password: "",
    role: "operator" as UserRole,
  });
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadUsers = useCallback(async () => {
    const res = await apiFetch("/api/users");
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadUsers();
  }, [isAdmin, loadUsers]);

  if (!isAdmin) {
    return (
      <div className="alert alert-error">
        Akses ditolak. Halaman Manajemen Pengguna hanya dapat diakses oleh role Admin.
      </div>
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await apiFetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: data.error || "Gagal menambah user." });
      return;
    }
    setUsers(data.users || []);
    setForm({ username: "", full_name: "", password: "", role: "operator" });
    setMsg({ type: "success", text: "Pengguna baru berhasil ditambahkan." });
  };

  const handleToggleRoleOrActive = async (u: UserRecord, patch: Partial<UserRecord>) => {
    setMsg(null);
    const res = await apiFetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: u.id,
        full_name: patch.full_name ?? u.full_name,
        role: patch.role ?? u.role,
        active: patch.active ?? u.active,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: data.error || "Gagal memperbarui user." });
      return;
    }
    setUsers(data.users || []);
  };

  const handleDelete = async (u: UserRecord) => {
    if (!confirm(`Hapus akun "${u.username}"?`)) return;
    const res = await apiFetch(`/api/users?id=${u.id}`, { method: "DELETE" });
    const data = await res.json();
    if (res.ok) setUsers(data.users || []);
    else setMsg({ type: "error", text: data.error || "Gagal menghapus." });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Manajemen Pengguna & Hak Akses (RBAC)</h1>
          <p>
            Kelola akun tim operasional: <strong>Admin</strong> (penuh), <strong>Operator</strong>{" "}
            (input/edit kapal & realisasi), dan <strong>Viewer</strong> (baca & export Excel).
          </p>
        </div>
      </div>

      {msg && (
        <div className={`alert ${msg.type === "error" ? "alert-error" : "alert-success"}`}>
          {msg.text}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Tambah Akun Baru</div>
        </div>
        <form className="card-body" onSubmit={handleAdd}>
          <div className="form-grid-4">
            <div className="field">
              <label>Username *</label>
              <input
                className="input"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="budi.ops"
              />
            </div>
            <div className="field">
              <label>Nama Lengkap *</label>
              <input
                className="input"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="Budi Santoso"
              />
            </div>
            <div className="field">
              <label>Password (min. 4) *</label>
              <input
                type="password"
                className="input"
                required
                minLength={4}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Role</label>
              <div style={{ display: "flex", gap: 8 }}>
                <select
                  className="select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                >
                  <option value="admin">Admin</option>
                  <option value="operator">Operator</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} /> Tambah
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Nama Lengkap</th>
                <th>Role</th>
                <th>Status</th>
                <th>Dibuat</th>
                <th className="center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <tr key={u.id}>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {u.username} {isSelf && <span className="badge badge-info">Anda</span>}
                    </td>
                    <td>{u.full_name}</td>
                    <td>
                      <select
                        className="select input-sm"
                        style={{ width: 120 }}
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          handleToggleRoleOrActive(u, { role: e.target.value as UserRole })
                        }
                      >
                        <option value="admin">Admin</option>
                        <option value="operator">Operator</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    </td>
                    <td>
                      <button
                        className={`badge ${u.active ? "badge-success" : "badge-danger"}`}
                        style={{ border: "none", cursor: isSelf ? "not-allowed" : "pointer" }}
                        disabled={isSelf}
                        onClick={() => handleToggleRoleOrActive(u, { active: u.active ? 0 : 1 })}
                      >
                        {u.active ? "AKTIF" : "NONAKTIF"}
                      </button>
                    </td>
                    <td className="mono" style={{ fontSize: 11.5, color: "#64748b" }}>
                      {u.created_at}
                    </td>
                    <td className="center">
                      {!isSelf && (
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ color: "var(--danger)" }}
                          onClick={() => handleDelete(u)}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function UsersPage() {
  return (
    <AppShell title="Manajemen Pengguna">
      <UsersContent />
    </AppShell>
  );
}
