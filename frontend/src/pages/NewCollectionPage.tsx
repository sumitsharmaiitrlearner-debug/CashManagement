import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crosshair, ImagePlus, MapPin, Send } from 'lucide-react';
import MapEmbed from '../components/MapEmbed';
import api, { apiError } from '../services/api';
import { compressImage } from '../services/image';
import { useAuth } from '../context/AuthContext';
import type { Category, Collection } from '../types';

const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

export default function NewCollectionPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number | null } | null>(null);
  const [geoMsg, setGeoMsg] = useState('Picking your location…');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Collection | null>(null);
  const previewRef = useRef('');

  useEffect(() => {
    api.get<Category[]>('/api/categories').then((res) => {
      setCategories(res.data);
      if (res.data.length > 0) setCategoryId((current) => current || String(res.data[0].id));
    }).catch(() => setError('Could not load categories.'));
  }, []);

  // Auto-pick location as soon as the page opens (browser prompts once).
  const pickLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoMsg('Location is not available on this device.');
      return;
    }
    setGeoMsg('Picking your location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setGeoMsg('');
      },
      () => setGeoMsg('Location permission denied — you can still submit without it.'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  };

  useEffect(() => {
    pickLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPhoto = async (file: File | null | undefined) => {
    if (!file) return;
    const compressed = await compressImage(file);
    setPhoto(compressed);
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = URL.createObjectURL(compressed);
    previewRef.current = url;
    setPreview(url);
    setError('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amountValue = Number(amount);
    if (!amount || Number.isNaN(amountValue) || amountValue <= 0) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    if (!categoryId) {
      setError('Choose a category.');
      return;
    }
    if (!photo) {
      setError('Add a photo of the cash — it is required for approval.');
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append('amount', String(amountValue));
      form.append('category_id', categoryId);
      form.append('photo', photo);
      if (note.trim()) form.append('note', note.trim());
      if (coords) {
        form.append('latitude', String(coords.lat));
        form.append('longitude', String(coords.lng));
      }
      const res = await api.post<Collection>('/api/collections', form);
      setDone(res.data);
      setAmount('');
      setNote('');
      setPhoto(null);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = '';
      setPreview('');
    } catch (err) {
      setError(apiError(err, 'Could not submit the collection. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const autoApproved = done.status === 'APPROVED';
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-border shadow-sm p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
          <Send className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900">
            {autoApproved ? 'Collection recorded & auto-approved' : 'Collection submitted'}
          </h1>
          <p className="text-sm text-muted mt-1">
            ₹{done.amount.toFixed(2)} · {done.category.name} ·{' '}
            {autoApproved ? 'approved automatically (Admin submission).' : 'sent for manager approval.'}
          </p>
        </div>
        <div className="flex gap-2 justify-center">
          <button
            onClick={() => setDone(null)}
            className="border border-border rounded-xl px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Record another
          </button>
          <Link
            to="/my"
            className="bg-primary hover:bg-primary-dark text-white rounded-xl px-4 py-2 text-sm font-medium"
          >
            View my collections
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">New Collection</h1>
      <p className="text-sm text-muted mb-5">Record cash collected, with photo and location.</p>

      <form onSubmit={submit} className="bg-white rounded-2xl border border-border shadow-sm p-5 space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Amount (₹) *</span>
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="mt-1 w-full border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Category *</span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="mt-1 w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>

        <div>
          <span className="text-sm font-medium text-gray-700">Photo of cash *</span>
          <div className="mt-1 flex items-start gap-3">
            <label className="flex-1 flex items-center justify-center gap-2 border border-dashed border-border rounded-xl px-3 py-4 text-sm text-gray-500 hover:border-primary hover:text-primary cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              {photo ? 'Change photo' : 'Take / choose photo'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => onPhoto(e.target.files?.[0])}
              />
            </label>
            {preview && (
              <img src={preview} alt="Cash preview" className="w-20 h-20 object-cover rounded-xl border border-border" />
            )}
          </div>
        </div>

        <div className="rounded-xl bg-gray-50 border border-border px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
              <MapPin className="w-4 h-4 text-primary" />
              {coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : geoMsg}
            </span>
            <button
              type="button"
              onClick={pickLocation}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <Crosshair className="w-3.5 h-3.5" /> Re-pick
            </button>
          </div>
          {coords && (
            <div className="mt-1.5 space-y-2">
              <a
                href={mapsLink(coords.lat, coords.lng)}
                target="_blank"
                rel="noreferrer"
                className="block text-xs text-primary hover:underline"
              >
                Open in Google Maps{coords.accuracy != null ? ` (±${Math.round(coords.accuracy)} m)` : ''}
              </a>
              <MapEmbed lat={coords.lat} lng={coords.lng} heightClass="h-28" />
            </div>
          )}
        </div>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Note (optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Where from, whom from…"
            className="mt-1 w-full border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </label>

        {user?.role === 'ADMIN' && (
          <p className="text-xs text-primary bg-primary/5 border border-primary/10 rounded-xl px-3 py-2">
            Admin submissions are approved automatically.
          </p>
        )}

        {error && (
          <p className="text-sm text-danger bg-red-50 border border-red-100 rounded-xl px-3 py-2">{error}</p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl py-2.5 text-sm transition-colors disabled:opacity-50"
        >
          {busy ? 'Submitting…' : user?.role === 'ADMIN' ? 'Record collection' : 'Submit for approval'}
        </button>
      </form>
    </div>
  );
}
