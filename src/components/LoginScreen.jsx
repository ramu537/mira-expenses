import { Camera, ShieldCheck, Target } from "lucide-react";
import { BrandMark } from "./AppShell";

const highlights = [
  { icon: Camera, text: "Type “₹250 lunch” or snap a receipt" },
  { icon: Target, text: "See your pace against one monthly budget" },
  { icon: ShieldCheck, text: "Private to your Google account" },
];

export default function LoginScreen({ onLogin, error, loading }) {
  return (
    <main className="login">
      <div className="login__inner">
        <div className="login__pitch">
          <div className="brand brand--login">
            <BrandMark />
            <span className="brand__copy"><strong>Mira</strong><small>Expenses</small></span>
          </div>
          <h1 className="login__title">Know where your money goes — in seconds.</h1>
          <ul className="login__highlights">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text}><span className="login__highlight-icon" aria-hidden="true"><Icon size={16} /></span>{text}</li>
            ))}
          </ul>
        </div>

        <section className="card login__card" aria-labelledby="login-card-title">
          <h2 id="login-card-title">Sign in to continue</h2>
          <p>Your expenses and budgets, synced and private.</p>
          {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
          <button className="google-button" type="button" onClick={onLogin} disabled={loading}>
            <svg width="20" height="20" viewBox="0 0 18 18" aria-hidden="true">
              <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62Z" />
              <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.960-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.340 0-4.330-1.58-5.040-3.710H.96v2.33A9 9 0 0 0 9 18Z" />
              <path fill="#FBBC05" d="M3.96 10.71A5.4 5.4 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3-2.33Z" />
              <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58A8.65 8.65 0 0 0 9 0 9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
            </svg>
            <span>{loading ? "Connecting securely…" : "Continue with Google"}</span>
          </button>
          <small className="login__footnote">No setup needed — log your first expense right after signing in.</small>
        </section>
      </div>
    </main>
  );
}
