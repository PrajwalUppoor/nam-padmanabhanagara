import { useMemo } from "react";

/** Light grain and darker corners laid over the picture. Never catches the mouse. */
export default function FilmLook() {
  const grain = useMemo(() => {
    const c = document.createElement("canvas"); c.width = c.height = 192; const x = c.getContext("2d")!, d = x.createImageData(192, 192);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data.set([v, v, v, 26], i); }
    x.putImageData(d, 0, 0); return `url(${c.toDataURL()})`;
  }, []);
  return <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1, backgroundImage: `radial-gradient(ellipse at 50% 48%, transparent 52%, rgba(20,10,4,.42) 118%), ${grain}` }} />;
}
