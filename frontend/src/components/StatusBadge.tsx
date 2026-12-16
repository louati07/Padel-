import type { ReservationStatus } from "../models/reservation";

const LABELS: Record<ReservationStatus, string> = {
  Pending: "En attente",
  Confirmed: "Confirmée",
  Cancelled: "Annulée",
  Completed: "Terminée",
};

export default function StatusBadge({ status }: { status: ReservationStatus }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{LABELS[status]}</span>;
}
