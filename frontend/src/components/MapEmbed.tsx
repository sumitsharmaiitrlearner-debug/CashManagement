interface Props {
  lat: number;
  lng: number;
  heightClass?: string;
}

const bbox = (lat: number, lng: number) => {
  const dLat = 0.0025;
  const dLng = 0.004;
  return [lng - dLng, lat - dLat, lng + dLng, lat + dLat].map((n) => n.toFixed(5)).join('%2C');
};

/** Small keyless OpenStreetMap preview pinned at the given coordinates. */
export default function MapEmbed({ lat, lng, heightClass = 'h-36' }: Props) {
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox(lat, lng)}&layer=mapnik&marker=${lat.toFixed(5)}%2C${lng.toFixed(5)}`;
  return (
    <iframe
      title={`Map preview for ${lat.toFixed(5)}, ${lng.toFixed(5)}`}
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className={`block w-full ${heightClass} rounded-xl border border-border bg-gray-100`}
    />
  );
}
