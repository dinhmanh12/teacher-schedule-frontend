/* Trang lịch với một dấu tích trắng */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="5" width="28" height="24" rx="5" fill="#2340d9" />
      <path d="M2 12h28" stroke="#8fa0ff" strokeWidth="2" />
      <path
        d="M10 2.5v6M22 2.5v6"
        stroke="#ff7a3d"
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
