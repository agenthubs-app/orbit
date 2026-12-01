import { I } from "../ns-ui";

/** Page-local glyphs copied from global-overlays-new-style.html JP (same paths in the mobile source). */
export function IOrbitSecondaryIcon({ name }: { name: string }) {
  switch (name) {
    case "folder": return <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" /></svg>;
    case "trash": return <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 13h9l1-13" /></svg>;
    case "copy": return <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" /><path d="M15.5 8.5V5.5a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3" /></svg>;
    case "alert": return <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4Z" /><path d="M12 10v4.5M12 17.3v.2" /></svg>;
    default: return <I n={name} />;
  }
}
