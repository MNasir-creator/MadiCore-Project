/** Maps Supabase Auth errors to plain-language messages without revealing whether an account exists. */
export function friendlyAuthError(message: string | undefined, code?: string): string {
  const m = (message ?? "").toLowerCase();
  if (code === "invalid_credentials" || m.includes("invalid login credentials"))
    return "Email or password is incorrect.";
  if (code === "email_not_confirmed" || m.includes("email not confirmed"))
    return "Confirm your email first. Open the link we sent when you registered.";
  if (code === "weak_password" || m.includes("password should"))
    return "Choose a stronger password: at least 10 characters, and not a common one.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || m.includes("rate limit"))
    return "Too many attempts. Wait a few minutes and try again.";
  if (code === "email_address_invalid" || code === "email_address_not_authorized")
    return "We can't send email to that address. Check it, or use a different email.";
  if (code === "request_timeout" || m.includes("error sending") || m.includes("confirmation email"))
    return "We couldn't send the confirmation email. Try again in a few minutes.";
  if (code === "user_already_exists" || code === "email_exists" || m.includes("already registered"))
    return "An account with this email already exists. Sign in instead, or use Forgot password.";
  if (code === "same_password") return "Your new password must be different from the old one.";
  if (code === "user_banned") return "This account is suspended. Contact the clinic.";
  return "Something went wrong. Try again in a moment.";
}
