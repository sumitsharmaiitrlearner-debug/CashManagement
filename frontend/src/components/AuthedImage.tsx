import { useEffect, useState } from 'react';
import api from '../services/api';

interface Props {
  src: string;
  alt: string;
  className?: string;
}

// Photos live behind an authenticated endpoint, so <img src> alone would 401.
// Fetch as a blob with the bearer token and render an object URL instead.
export default function AuthedImage({ src, alt, className = '' }: Props) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let active = true;
    let created = '';
    api
      .get(src, { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        created = URL.createObjectURL(res.data);
        setUrl(created);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [src]);

  if (!url) {
    return <div className={`${className} bg-gray-100 animate-pulse`} aria-label={alt} />;
  }
  return <img src={url} alt={alt} className={className} />;
}
