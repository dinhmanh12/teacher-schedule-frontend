/* Trang lịch với một dấu tích phấn vàng */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="5" width="28" height="24" rx="5" fill="#2f7d5c" />
      <path d="M2 12h28" stroke="#17352b" strokeWidth="2" />
      <path
        d="M10 2.5v6M22 2.5v6"
        stroke="#f2c14e"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="m10.5 20.5 4 4 8-8.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
