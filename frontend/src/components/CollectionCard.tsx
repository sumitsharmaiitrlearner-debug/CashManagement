import { useState, type ReactNode } from 'react';
import { Clock, MapPin, User as UserIcon, X } from 'lucide-react';
import AuthedImage from './AuthedImage';
import MapEmbed from './MapEmbed';
import StatusChip from './StatusChip';
import type { Collection } from '../types';

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

interface Props {
  item: Collection;
  showStaff?: boolean;
  actions?: ReactNode;
}

export default function CollectionCard({ item, showStaff = false, actions }: Props) {
  const [zoom, setZoom] = useState(false);
  const hasLocation = item.latitude != null && item.longitude != null;

  return (
    <>
      <div className="bg-white rounded-2xl border border-border shadow-sm p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xl font-bold text-gray-900">₹{item.amount.toFixed(2)}</p>
            <p className="text-xs text-muted">{item.category.name}</p>
          </div>
          <StatusChip status={item.status} />
        </div>

        <div className="flex items-start gap-3">
          <button
            onClick={() => setZoom(true)}
            className="shrink-0 rounded-xl overflow-hidden border border-border w-20 h-20 hover:opacity-90"
            title="View full photo"
          >
            <AuthedImage src={item.photo_url} alt={`Cash photo ${item.id}`} className="w-20 h-20 object-cover" />
          </button>
          <div className="text-sm space-y-1 min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-gray-700">
              <Clock className="w-3.5 h-3.5 text-muted shrink-0" />
              <span>
                <span className="text-muted">Collected on:</span> {fmtWhen(item.created_at)}
              </span>
            </p>
            {showStaff && (
              <p className="flex items-center gap-1.5 text-gray-700">
                <UserIcon className="w-3.5 h-3.5 text-muted shrink-0" />
                <span>
                  <span className="text-muted">Collected by:</span>{' '}
                  <span className="font-medium">{item.staff.name}</span>
                </span>
              </p>
            )}
            {item.note && <p className="text-gray-500 break-words">{item.note}</p>}
          </div>
        </div>

        {hasLocation && item.latitude != null && item.longitude != null && (
          <div className="rounded-xl bg-gray-50 border border-border px-3 py-2 space-y-1">
            <p className="flex items-center gap-1.5 text-sm text-gray-700">
              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>
                <span className="text-muted">Location:</span> {item.latitude.toFixed(5)},{' '}
                {item.longitude.toFixed(5)}
              </span>
            </p>
            <a
              href={mapsLink(item.latitude, item.longitude)}
              target="_blank"
              rel="noreferrer"
              className="block text-[11px] leading-snug text-primary hover:underline break-all pl-5"
              title="Open map location"
            >
              {mapsLink(item.latitude, item.longitude)}
            </a>
            <div className="pt-1">
              <MapEmbed lat={item.latitude} lng={item.longitude} />
            </div>
          </div>
        )}

        {item.status === 'REJECTED' && item.remark && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
            Rejected: {item.remark}
          </p>
        )}
        {item.status === 'APPROVED' && item.decided_by && (
          <p className="text-xs text-muted">
            Approved by {item.decided_by.name}
            {item.decided_at ? ` · ${fmtWhen(item.decided_at)}` : ''}
          </p>
        )}

        {actions && <div className="flex items-center gap-2 pt-1 border-t border-border">{actions}</div>}
      </div>

      {zoom && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          onClick={() => setZoom(false)}
        >
          <button
            className="absolute top-4 right-4 text-white/90 hover:text-white"
            onClick={() => setZoom(false)}
            aria-label="Close"
          >
            <X className="w-6 h-6" />
          </button>
          <AuthedImage
            src={item.photo_url}
            alt={`Cash photo ${item.id}`}
            className="max-w-full max-h-[85vh] rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
}
