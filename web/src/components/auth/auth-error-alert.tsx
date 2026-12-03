type AuthErrorAlertProps = {
  message?: string | null;
};

export function AuthErrorAlert({ message }: AuthErrorAlertProps) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm leading-6 text-destructive"
    >
      {message}
    </div>
  );
}
