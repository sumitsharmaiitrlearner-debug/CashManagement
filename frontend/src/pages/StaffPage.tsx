import { useCallback, useEffect, useState } from 'react';
import { Check, KeyRound, Pencil, Plus, RotateCcw, UserX, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { apiError } from '../services/api';
import type { Role, User } from '../types';

const ROLE_LABEL: Record<Role, string> = {
  STAFF: 'Cash Collector',
  MANAGER: 'Manager',
  ADMIN: 'Admin',
};

const inputCls =
  'w-full border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';

export default function StaffPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const creatableRoles: Role[] = isAdmin ? ['STAFF', 'MANAGER'] : ['STAFF'];

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create form
  const [name, setName] = useState('');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('STAFF');
  const [busy, setBusy] = useState(false);

  // Inline edit
  const [editId, setEditId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<Role>('STAFF');

  // Password reset
  const [pwId, setPwId] = useState<number | null>(null);
  const [newPw, setNewPw] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    api
      .get<User[]>('/api/users', { params: { include_inactive: true } })
      .then((res) => {
        setUsers(res.data);
        setError('');
      })
      .catch((err) => setError(apiError(err, 'Could not load staff.')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!name.trim()) {
      setError("Enter the staff member's name.");
      return;
    }
    if (!/^[a-z0-9][a-z0-9_.-]{2,49}$/.test(loginId.trim().toLowerCase())) {
      setError('Login ID must be 3-50 characters — letters, digits, dot, dash or underscore.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.post<User>('/api/users', {
        name: name.trim(),
        login_id: loginId.trim().toLowerCase(),
        password,
        role,
      });
      setName('');
      setLoginId('');
      setPassword('');
      setRole('STAFF');
      setSuccess(`${res.data.name} created — login ID: ${res.data.login_id}`);
      load();
    } catch (err) {
      setError(apiError(err, 'Could not create the staff member.'));
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async (target: User) => {
    setError('');
    if (!editName.trim()) {
      setError('Name cannot be empty.');
      return;
    }
    const body: Record<string, unknown> = { name: editName.trim() };
    if (isAdmin && editRole !== target.role) body.role = editRole;
    try {
      await api.put(`/api/users/${target.id}`, body);
      setEditId(null);
      load();
    } catch (err) {
      setError(apiError(err, 'Could not update the staff member.'));
    }
  };

  const toggleActive = async (target: User) => {
    setError('');
    try {
      await api.put(`/api/users/${target.id}`, { active: !target.active });
      load();
    } catch (err) {
      setError(apiError(err, 'Could not update the staff member.'));
    }
  };

  const resetPassword = async (target: User) => {
    setError('');
    if (newPw.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    try {
      await api.put(`/api/users/${target.id}/password`, { password: newPw });
      setPwId(null);
      setNewPw('');
      setSuccess(`Password updated for ${target.name}.`);
    } catch (err) {
      setError(apiError(err, 'Could not reset the password.'));
    }
  };

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
        <p className="text-sm text-muted mt-1">
          {isAdmin
            ? 'Create Managers and Cash Collectors, edit accounts and reset passwords.'
            : 'Create Cash Collector accounts, edit them and reset passwords.'}
        </p>
      </div>

      <form onSubmit={create} className="bg-white rounded-2xl border border-border shadow-sm p-4 mb-5 space-y-3">
        <h2 className="font-semibold text-gray-900 text-sm">New staff member</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-gray-500">Full name *</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="e.g. Ramesh Kumar"
              className={`mt-1 ${inputCls}`}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-gray-500">Login ID *</span>
            <input
              value={loginId}
              onChange={(e) => setLoginId(e.target.value.toLowerCase())}
              maxLength={50}
              placeholder="e.g. ramesh"
              autoComplete="off"
              className={`mt-1 ${inputCls}`}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-gray-500">Password *</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={200}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              className={`mt-1 ${inputCls}`}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-gray-500">Role *</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className={`mt-1 bg-white ${inputCls}`}
            >
              {creatableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!isAdmin && (
          <p className="text-xs text-muted">
            Managers can create Cash Collector accounts. Manager accounts are created by an Admin only.
          </p>
        )}
        {error && (
          <p className="text-sm text-danger bg-red-50 border border-red-100 rounded-xl px-3 py-2">{error}</p>
        )}
        {success && (
          <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
            {success}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="flex items-center gap-1.5 bg-primary hover:bg-primary-dark text-white font-medium rounded-xl px-4 py-2.5 text-sm disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> {busy ? 'Creating…' : 'Add staff'}
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs text-gray-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Login ID</th>
                <th className="px-4 py-2.5 font-medium">Role</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((u) => (
                <tr key={u.id} className={u.active ? '' : 'bg-gray-50/60'}>
                  <td className="px-4 py-3">
                    {editId === u.id ? (
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={100}
                        autoFocus
                        className="border border-border rounded-lg px-2 py-1 text-sm w-36"
                      />
                    ) : (
                      <span className={u.active ? 'font-medium text-gray-900' : 'text-gray-400 line-through'}>
                        {u.name}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600 font-mono text-xs">{u.login_id}</td>
                  <td className="px-4 py-3">
                    {editId === u.id && isAdmin ? (
                      <select
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value as Role)}
                        className="border border-border rounded-lg px-2 py-1 text-sm bg-white"
                      >
                        <option value="STAFF">Cash Collector</option>
                        <option value="MANAGER">Manager</option>
                      </select>
                    ) : (
                      <span
                        className={`text-xs font-medium rounded-full px-2 py-0.5 border ${
                          u.role === 'MANAGER'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                        }`}
                      >
                        {ROLE_LABEL[u.role]}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs ${u.active ? 'text-emerald-600' : 'text-gray-400'}`}>
                      {u.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {editId === u.id ? (
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => saveEdit(u)}
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditId(null)}
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : pwId === u.id ? (
                      <div className="flex justify-end items-center gap-1">
                        <input
                          type="password"
                          value={newPw}
                          onChange={(e) => setNewPw(e.target.value)}
                          placeholder="New password"
                          autoFocus
                          className="border border-border rounded-lg px-2 py-1 text-sm w-32"
                        />
                        <button
                          onClick={() => resetPassword(u)}
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                          title="Save password"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setPwId(null);
                            setNewPw('');
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => {
                            setEditId(u.id);
                            setEditName(u.name);
                            setEditRole(u.role);
                            setPwId(null);
                            setError('');
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-primary hover:bg-gray-50"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setPwId(u.id);
                            setNewPw('');
                            setEditId(null);
                            setError('');
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-primary hover:bg-gray-50"
                          title="Reset password"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => toggleActive(u)}
                          className={`p-1.5 rounded-lg hover:bg-gray-50 ${
                            u.active ? 'text-gray-400 hover:text-red-600' : 'text-emerald-600'
                          }`}
                          title={u.active ? 'Deactivate' : 'Reactivate'}
                        >
                          {u.active ? <UserX className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-sm text-muted">
                    No staff members yet — create one above.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-sm text-muted">
                    Loading…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
