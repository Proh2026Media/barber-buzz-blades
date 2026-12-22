export function Gesto() {
  return (
    <svg
      className="gesto"
      viewBox="0 0 104 120"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g className="toque">
        <g className="flechas">
          <path d="m34 33 12-12 12 12" />
          <path d="m34 20 12-12 12 12" />
        </g>
        <path className="trilha" d="M46 73V40" strokeDasharray="1 8" />
        <g className="mao">
          <circle className="onda" cx="46" cy="70" r="13" />
          <circle className="alvo" cx="46" cy="70" r="8.3" />
          <path
            fill="#181810"
            fillOpacity=".62"
            d="M41 91V71a5 5 0 0 1 10 0v12a4.9 4.9 0 0 1 9.7 0v3a4.7 4.7 0 0 1 9.4 0v2.3a4.5 4.5 0 0 1 9 0v10.2c0 12-7.3 18.1-18.4 18.1-8 0-12.2-2.1-17.1-7.4L30.1 94.6c-3.6-4.3 1.3-9 5.4-6.3L41 92.7"
          />
        </g>
      </g>
      <g className="roda">
        <rect x="31" y="8" width="42" height="65" rx="21" fill="#11110f" fillOpacity=".54" />
        <path className="cursor" d="M52 21v10" strokeWidth="5.5" />
        <g className="flechas">
          <path d="m40 84 12 12 12-12" />
          <path d="m40 97 12 12 12-12" />
        </g>
      </g>
    </svg>
  );
}
