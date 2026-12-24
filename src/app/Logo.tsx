/** Símbolo: o arco do dia, com o sol no meio-dia, sobre a linha do horizonte. */
export const Mark = ({ size = 32 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden><path d="M7 36a17 17 0 0 1 34 0" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><circle cx="24" cy="19" r="8.5" fill="var(--sun)" stroke="var(--mark-bg, var(--brand))" strokeWidth="4" /></svg>;
export const Logo = ({ size = 32 }: { size?: number }) => <span className="logo"><Mark size={size} />norte</span>;
