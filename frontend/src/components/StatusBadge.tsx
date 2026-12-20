import type { ReservationStatus } from "../models/reservation";
import { STATUS_LABELS } from "../utils/format";

export default function StatusBadge({ status }: { status: ReservationStatus }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{STATUS_LABELS[status]}</span>;
}
