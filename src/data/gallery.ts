// src/data/gallery.ts
import manifestJson from './gallery.manifest.json';

export interface Album {
  slug: string;
  title: string;
  description?: string;
  date?: string;
  private?: boolean;
  password?: string;
}

export const albums: Album[] = [
  {
    slug: 'wander',
    title: 'Wander',
    description: 'Mountains, coastlines and quiet streets along the way.',
    date: '2026',
  },
  {
    slug: 'moments',
    title: 'Moments',
    description: 'Small scenes from ordinary days.',
    date: '2026',
  },
  {
    slug: 'private',
    title: 'Private',
    description: 'Only for family.',
    date: '2026',
    private: true,
    password: 'dawn-mist-742641',
  },
];

export interface Photo {
  filename: string;
  alt: string;
  thumbnailUrl: string;
  largeUrl: string;
  downloadUrl: string;
}

interface Manifest {
  baseUrl: string;
  prefix: string;
  albums: Record<string, string[]>;
}

const manifest = manifestJson as Manifest;
const baseUrl = manifest.baseUrl.replace(/\/+$/, '');
const prefix = (manifest.prefix ?? 'gallery').replace(/^\/+|\/+$/g, '');

const imageStyle = (width: number) => `?x-oss-process=image/resize,m_lfit,w_${width}/format,webp/quality,q_80`;

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

function objectUrl(slug: string, filename: string): string {
  return `${baseUrl}/${encodePath(prefix)}/${encodeURIComponent(slug)}/${encodeURIComponent(filename)}`;
}

export function getPhotos(slug: string): Photo[] {
  const album = albums.find((a) => a.slug === slug);
  const filenames = manifest.albums[slug] ?? [];

  return filenames.map((filename) => {
    const url = objectUrl(slug, filename);
    const stem = filename.replace(/\.[^.]+$/, '');
    return {
      filename,
      alt: album ? `${album.title} — ${stem}` : stem,
      thumbnailUrl: url + imageStyle(960),
      largeUrl: url + imageStyle(1920),
      // Objects carry a Content-Disposition: attachment header set at upload time
      downloadUrl: url,
    };
  });
}

export function getCover(album: Album): Photo | undefined {
  return getPhotos(album.slug)[0];
}
