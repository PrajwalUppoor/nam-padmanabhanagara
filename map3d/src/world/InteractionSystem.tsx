import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useCarStore } from "@/state/carStore";
import { getFrameInput } from "@/game/input";
import { useWorldCraftStore } from "./worldStore";
import { latLngToWorld } from "./geoWorld";
import { GROUND_Y } from "@/game/vehicles";
import { doingAt, OPEN_PHONE } from "@/we4/doings";
import type { InteractionSpec } from "./types";
import { useGDevelopStore } from "@/gdevelop/gdevelopStore";

/**
 * F / interact near craft interaction zones.
 * Actions: enter_interior (toggle open OR open GDevelop scene), heal, repair, open_shop, talk.
 *
 * GDevelop hybrid: if payload.gdevelopScene (or engine==="gdevelop") is set, opens GDevelopHost iframe.
 */
export function InteractionSystem({ playerRef }: { playerRef: React.RefObject<THREE.Group | null> }) {
  const objects = useWorldCraftStore((s) => s.doc.objects);
  const interactions = useMemo(() =>
    objects.filter((o): o is InteractionSpec => o.kind === "interaction"), [objects]);
  const upsertObject = useWorldCraftStore((s) => s.upsertObject);
  const getObject = useWorldCraftStore((s) => s.getObject);
  const consumed = useRef(false);
  const setHealth = useCarStore((s) => s.setHealth);
  const setCash = useCarStore((s) => s.setCash);
  const cash = useCarStore((s) => s.cash);
  const openScene = useGDevelopStore((s) => s.openScene);
  const loadCatalog = useGDevelopStore((s) => s.loadCatalog);
  const gdSession = useGDevelopStore((s) => s.session);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useFrame(() => {
    if (!playerRef.current || gdSession) return;
    const input = getFrameInput();
    // Vehicle entry/exit has priority when F would otherwise trigger both actions.
    const car=useCarStore.getState();
    if(car.isInVehicle || car.nearbyVehicleId){
      (window as any).__GTA_NEAR_INTERACT__=null;
      if (input.more) window.dispatchEvent(new Event(OPEN_PHONE));
      consumed.current=false;
      return;
    }
    const p = playerRef.current.position;
    let second: (() => void) | undefined;
    let nearest: InteractionSpec | null = null;
    let best = Infinity;
    for (const z of interactions) {
      const w = latLngToWorld(z.lat, z.lng, GROUND_Y);
      const d = p.distanceTo(w);
      const r = z.radius ?? 3;
      if (d < r && d < best) {
        best = d;
        nearest = z;
      }
    }
    (window as any).__GTA_NEAR_INTERACT__ = nearest
      ? { id: nearest.id, prompt: nearest.prompt, action: nearest.action, payload: nearest.payload }
      : null;
    if (!nearest) {
      const doing = doingAt(p); if (doing) (window as any).__GTA_NEAR_INTERACT__ = { id: doing.id, prompt: doing.prompt, more: doing.more?.prompt, action: "custom" };
      second = doing?.more?.run;
      if (doing && input.interact && !consumed.current) { consumed.current = true; doing.run(); }
    }

    if (input.more) { if (second) second(); else window.dispatchEvent(new Event(OPEN_PHONE)); }

    if (input.interact && !consumed.current && nearest) {
      consumed.current = true;
      const payload = nearest.payload || {};
      const sceneId =
        (typeof payload.gdevelopScene === "string" && payload.gdevelopScene) ||
        (payload.engine === "gdevelop" && typeof payload.sceneId === "string" && payload.sceneId) ||
        null;

      if (sceneId && (nearest.action === "enter_interior" || nearest.action === "open_shop" || nearest.action === "custom")) {
        const opened = openScene(sceneId);
        if (opened) return;
        console.warn("[gdevelop] scene not in catalog:", sceneId);
      }

      if (nearest.action === "enter_interior" && nearest.targetId) {
        const interior = getObject(nearest.targetId);
        if (interior && interior.kind === "interior") {
          upsertObject({ ...interior, open: interior.open === false ? true : false });
        }
      } else if (nearest.action === "heal") {
        setHealth(100);
      } else if (nearest.action === "repair") {
        setCash(Math.max(0, cash - 500));
      }
      // talk / open_shop without gdevelop — HUD reads __GTA_NEAR_INTERACT__
    }
    if (!input.interact) consumed.current = false;
  });

  return null;
}
