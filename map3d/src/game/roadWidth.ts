/** Width of the tarmac as drawn, in metres. Everything placed beside a road must use this too. */
export function isDevegowdaKadirenahalliCorridor(road: any): boolean {
  const name = (road.name || "").toLowerCase();
  if (name.includes("outer ring") || name.includes("puttalingaiah") || name.includes("100 feet") || name.includes("devegowda")) {
    return true;
  }
  let geom = road.geometry;
  if (typeof geom === "string") {
    try { geom = JSON.parse(geom); } catch { return false; }
  }
  if (!geom || !geom.length) return false;
  // Bounding box between Devegowda Petrol Bunk (12.9175, 77.5555) and Kadirenahalli (12.915, 77.561)
  const inCorridor = geom.some((pt: any) => pt.lat >= 12.914 && pt.lat <= 12.923 && pt.lng >= 77.552 && pt.lng <= 77.564);
  const isMajorType = ["trunk", "primary", "secondary", "trunk_link", "motorway", "motorway_link"].includes(road.road_type);
  return inCorridor && isMajorType;
}

export function roadCarriagewayWidth(road: any): number {
  if (["footway", "path", "steps", "cycleway", "pedestrian"].includes(road.road_type)) return Math.min(4, Math.max(0.8, Number(road.width) || 2));
  
  // Devegowda Petrol Bunk to Kadirenahalli arterial corridor is a major wide dual-carriageway (Outer Ring / 100ft road)
  if (isDevegowdaKadirenahalliCorridor(road)) {
    return 22; // full arterial width instead of shrunk 8m
  }

  if (road.width_source && Number(road.width)>0) return Math.min(22, Math.max(2, Number(road.width)));
  const lanes = parseInt(road.lanes, 10);
  if (!isNaN(lanes) && lanes > 0) return Math.min(22, Math.max(3.5, lanes * 3.5));
  const w = parseFloat(road.width);
  if (!isNaN(w) && w > 0) return Math.min(22, Math.max(3.5, w));
  const t = road.road_type || "";
  if (t === "trunk" || t === "motorway") return 18;
  if (t === "primary" || t === "trunk_link" || t === "motorway_link") return 14;
  if (t === "secondary") return 10;
  if (t === "tertiary") return 7.5;
  if (t === "residential" || t === "living_street" || t === "unclassified") return 5.5;
  if (t === "service" || t === "alley") return 3.8;
  if (["footway", "path", "steps", "cycleway", "pedestrian"].includes(t)) return 2.4;
  return 5.5;
}
