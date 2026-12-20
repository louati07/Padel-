import { Link } from "react-router-dom";
import Icon from "./Icon";

/** Colour = meaning, the same everywhere in the staff area. */
export type IconTone = "neutral" | "success" | "warning" | "danger" | "info";

interface Props {
  icon: string;
  label: string; // what the button does, e.g. "Confirmer la réservation #3"
  tone?: IconTone;
  onClick?: () => void;
  to?: string; // a link (navigation) instead of a button (action)
  disabled?: boolean;
}

/**
 * Square action button that shows only an icon.
 * - the label is the accessible name (screen readers) AND a tooltip shown on hover or keyboard focus;
 * - the colour follows the meaning: green = confirm, amber = cancel, red = delete, violet = finish;
 * - the clickable area is 36 px (44 px on touch screens, see app.css).
 */
export default function IconButton({ icon, label, tone = "neutral", onClick, to, disabled = false }: Props) {
  const className = `icon-btn icon-btn-${tone}`;
  if (to) {
    return (
      <Link to={to} className={className} aria-label={label} data-tooltip={label}>
        <Icon name={icon} size={17} />
      </Link>
    );
  }
  return (
    <button type="button" className={className} aria-label={label} data-tooltip={label} onClick={onClick} disabled={disabled}>
      <Icon name={icon} size={17} />
    </button>
  );
}

/** Empty space of the size of a button: keeps each action in the same column on every row. */
export function IconSlot() {
  return <span className="icon-btn-slot" aria-hidden="true" />;
}
