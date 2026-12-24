export type StreetViewPoint = {
  lat: number;
  lng: number;
  pano_id: string;
  date: string | null;
};

type StreetViewGrid = { rows: StreetViewPoint[] };

let gridPromise: Promise<StreetViewPoint[]> | null = null;

/** Load cached panorama metadata. Imagery is requested only when a user opens a panorama. */
export function loadStreetViewGrid(): Promise<StreetViewPoint[]> {
  if (!gridPromise) {
    gridPromise = fetch('/data/streetview-grid.json', { cache: 'force-cache' })
      .then((response) => {
        if (!response.ok) throw new Error(`Street View metadata unavailable (${response.status})`);
        return response.json() as Promise<StreetViewGrid>;
      })
      .then((data) => Array.isArray(data.rows) ? data.rows.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&typeof p.pano_id==='string') : [])
      .catch(error=>{gridPromise=null;throw error;});
  }
  return gridPromise;
}

export function nearestStreetView(points: StreetViewPoint[], lat: number, lng: number): StreetViewPoint | null {
  let best: StreetViewPoint | null = null;
  let distance = Infinity;
  for (const point of points) {
    const dLat = point.lat - lat;
    const dLng = (point.lng - lng) * Math.cos((lat * Math.PI) / 180);
    const d = dLat * dLat + dLng * dLng;
    if (d < distance) { distance = d; best = point; }
  }
  return best;
}
