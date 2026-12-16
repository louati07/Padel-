/** Red message box; renders nothing when there is no message. */
export default function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="alert alert-error" role="alert">
      {message}
    </div>
  );
}
