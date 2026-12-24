import { useCallback, useEffect, useState } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import api, { apiError } from '../services/api';
import type { Category } from '../types';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .get<Category[]>('/api/categories', { params: { include_inactive: true } })
      .then((res) => {
        setCategories(res.data);
        setError('');
      })
      .catch((err) => setError(apiError(err, 'Could not load categories.')));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) {
      setError('Enter a category name (at least 2 characters).');
      return;
    }
    setBusy(true);
    try {
      await api.post('/api/categories', { name: newName.trim() });
      setNewName('');
      load();
    } catch (err) {
      setError(apiError(err, 'Could not add the category.'));
    } finally {
      setBusy(false);
    }
  };

  const saveRename = async (id: number) => {
    if (editName.trim().length < 2) {
      setError('Enter a category name (at least 2 characters).');
      return;
    }
    try {
      await api.put(`/api/categories/${id}`, { name: editName.trim() });
      setEditingId(null);
      load();
    } catch (err) {
      setError(apiError(err, 'Could not rename the category.'));
    }
  };

  const toggleActive = async (category: Category) => {
    try {
      await api.put(`/api/categories/${category.id}`, { active: !category.active });
      load();
    } catch (err) {
      setError(apiError(err, 'Could not update the category.'));
    }
  };

  return (
    <div className="max-w-2xl">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
        <p className="text-sm text-muted mt-1">Tags staff can attach to a cash collection.</p>
      </div>

      <form onSubmit={add} className="flex gap-2 mb-4">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New category name…"
          maxLength={50}
          className="flex-1 border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <button
          type="submit"
          disabled={busy}
          className="flex items-center gap-1.5 bg-primary hover:bg-primary-dark text-white font-medium rounded-xl px-4 py-2.5 text-sm disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Add
        </button>
      </form>

      {error && <p className="text-sm text-danger mb-4">{error}</p>}

      <div className="bg-white rounded-2xl border border-border shadow-sm divide-y divide-border">
        {categories.map((category) => (
          <div key={category.id} className="flex items-center gap-3 px-4 py-3">
            {editingId === category.id ? (
              <>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={50}
                  autoFocus
                  className="flex-1 border border-border rounded-lg px-3 py-1.5 text-sm"
                />
                <button onClick={() => saveRename(category.id)} className="text-emerald-600 hover:text-emerald-700" title="Save">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => setEditingId(null)} className="text-gray-400 hover:text-gray-600" title="Cancel">
                  <X className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <span className={`flex-1 text-sm font-medium ${category.active ? 'text-gray-900' : 'text-gray-400 line-through'}`}>
                  {category.name}
                </span>
                {!category.active && (
                  <span className="text-xs text-muted border border-border rounded-full px-2 py-0.5">Inactive</span>
                )}
                <button
                  onClick={() => {
                    setEditingId(category.id);
                    setEditName(category.name);
                    setError('');
                  }}
                  className="text-gray-400 hover:text-primary"
                  title="Rename"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => toggleActive(category)}
                  className={`text-xs font-medium rounded-lg px-2.5 py-1 border ${
                    category.active
                      ? 'text-red-600 border-red-100 hover:bg-red-50'
                      : 'text-emerald-600 border-emerald-100 hover:bg-emerald-50'
                  }`}
                >
                  {category.active ? 'Deactivate' : 'Reactivate'}
                </button>
              </>
            )}
          </div>
        ))}
        {categories.length === 0 && (
          <p className="px-4 py-6 text-sm text-muted text-center">No categories yet — add one above.</p>
        )}
      </div>
    </div>
  );
}
