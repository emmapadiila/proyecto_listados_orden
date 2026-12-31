/** Ilustración del cuaderno de cobros. */
export function NotebookArt() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 340 252"
      fill="none"
      className="h-auto w-full max-w-[290px] drop-shadow-[0_13px_15px_#87204e20]"
    >
      <defs>
        <linearGradient
          id="art-cover"
          x1="106"
          y1="26"
          x2="246"
          y2="223"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fbbcd8" />
          <stop offset="1" stopColor="#eb7eab" />
        </linearGradient>
        <linearGradient
          id="art-sheet"
          x1="129"
          y1="52"
          x2="211"
          y2="205"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fffefa" />
          <stop offset="1" stopColor="#fff0dd" />
        </linearGradient>
        <linearGradient
          id="art-coin"
          x1="247"
          y1="149"
          x2="290"
          y2="227"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fff7ca" />
          <stop offset="1" stopColor="#ffd475" />
        </linearGradient>
      </defs>
      <path
        d="M51 173c-5-61 44-122 110-135 80-15 145 15 157 80 9 51-48 107-112 120-75 16-150-9-155-65Z"
        fill="#fff3c4"
        fillOpacity=".8"
      />
      <path
        d="M38 159C52 82 130 28 213 39c68 9 107 48 108 93m-7 27c-14 36-49 63-93 77"
        stroke="#a63f68"
        strokeOpacity=".48"
        strokeDasharray="3 6"
        strokeLinecap="round"
      />
      <path
        d="M49 60c2 11 8 17 19 19-11 2-17 8-19 19-2-11-8-17-19-19 11-2 17-8 19-19ZM286 34c2 10 7 15 17 17-10 2-15 7-17 17-2-10-7-15-17-17 10-2 15-7 17-17Z"
        fill="#9c355f"
      />
      <circle cx="74" cy="129" r="3" fill="#e669a0" />
      <circle cx="306" cy="99" r="3" fill="#e669a0" />
      <g transform="rotate(-10 170 126)">
        <rect x="99" y="28" width="146" height="196" rx="22" fill="#b64d78" opacity=".24" />
        <rect
          x="94"
          y="22"
          width="146"
          height="194"
          rx="21"
          fill="url(#art-cover)"
          stroke="#aa4c72"
          strokeWidth="1.5"
        />
        <rect
          x="110"
          y="29"
          width="125"
          height="179"
          rx="15"
          fill="url(#art-sheet)"
          stroke="#fff9ed"
        />
        <path d="M114 48v145" stroke="#f0bfd0" strokeWidth="2" />
        {[51, 82, 113, 144, 175].map((y) => (
          <path
            key={y}
            d={`M87 ${y}h19m-19 1h19`}
            stroke="#793456"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
        <rect x="131" y="53" width="60" height="9" rx="4.5" fill="#743553" />
        <rect x="131" y="70" width="38" height="4" rx="2" fill="#cb87a2" />
        {[96, 126, 156].map((y, indice) => (
          <g key={y}>
            <rect
              x="132"
              y={y}
              width="14"
              height="14"
              rx="4"
              fill={indice === 1 ? "#ffe58f" : "#fbcfe8"}
            />
            <path
              d={`m135 ${y + 7} 3 3 5-6`}
              stroke="#873659"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="154"
              y={y + 4}
              width={indice === 1 ? 39 : 53}
              height="5"
              rx="2.5"
              fill={indice === 1 ? "#d8a36d" : "#d39ab1"}
            />
          </g>
        ))}
        <path d="M132 189h67" stroke="#ecd6ce" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="rotate(10 262 181)">
        <circle cx="263" cy="187" r="39" fill="#c18455" opacity=".35" />
        <circle cx="260" cy="181" r="39" fill="url(#art-coin)" stroke="#b37a4d" strokeWidth="1.5" />
        <circle cx="260" cy="181" r="31" stroke="#c38c59" strokeDasharray="2 3" />
        <path
          d="M260 164v34m10-29h-13c-10 0-11 12 0 12h6c10 0 10 12 0 12h-13"
          stroke="#863a5c"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
