const TRAZOS = {
  brand: "M3 13h4l3-7 4 12 3-5h4",
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
  moves: "M4 7h16m-4-4 4 4-4 4m4 6H4m4-4-4 4 4 4",
  chart: "M4 20V4m0 16h16M9 16v-4m5 4V8m5 8V5",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  plus: "M12 5v14M5 12h14",
  search: "M21 21l-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  calendar:
    "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v4m10-4v4M3 10h18",
  wallet:
    "M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2m17 2H5a2 2 0 0 1-2-2v12a2 2 0 0 0 2 2h15v-4m1-8h-5a4 4 0 0 0 0 8h5zM16 12h.01",
  up: "M7 17 17 7M7 7h10v10",
  down: "M17 7 7 17m0-10v10h10",
  chevron: "m9 18 6-6-6-6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  bag: "M5 8h14l1 13H4L5 8Zm4 2V6a3 3 0 0 1 6 0v4",
  card: "M3 6h18v12H3zM3 10h18m-14 4h4",
  coins:
    "M12 7c0 2-2 3-5 3S2 9 2 7s2-3 5-3 5 1 5 3Zm0 0v5c0 2-2 3-5 3s-5-1-5-3V7m0 5v5c0 2 2 3 5 3 2 0 4-1 5-2m2-8c1-1 2-1 3-1 3 0 5 1 5 3s-2 3-5 3-5-1-5-3 2-3 5-3m5 3v5c0 2-2 3-5 3s-5-1-5-3v-5",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 16h2",
  close: "m6 6 12 12M18 6 6 18",
  check: "m5 12 4 4L19 6",
  eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  hidden: "m3 3 18 18M10 6c7-1 12 6 12 6s-1 2-4 4M6 7c-3 2-4 5-4 5s4 6 10 6c1 0 2 0 3-.5",
  sort: "M8 5v14m-4-4 4 4 4-4m4 4V5m-4 4 4-4 4 4",
  info: "M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18",
  back: "M20 12H5m6 6-6-6 6-6",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m16-6a4 4 0 0 1 4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8",
  history: "M3 12a9 9 0 1 1 2.8 6.5M3 5v7h7m2-5v5l3 2",
  edit: "m14 6 4 4m-13 9 4-1 11-11a2.8 2.8 0 0 0-4-4L5 14z",
  paste:
    "M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3m-6-2h6v5H9zM8 12h8m-8 4h6",
  box: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10M7.5 5l9 4",
  scale: "M5 9h14l2 11H3L5 9Zm3 0V7a4 4 0 0 1 8 0v2m-7 6h6",
  archive: "M3 5h18v4H3zM5 9v10h14V9m-9 4h4",
  exit: "M9 4H5v16h4m5-4 4-4-4-4m4 4H9",
  share: "M12 15V3m0 0 4 4m-4-4L8 7m-3 5v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7",
  download: "M12 3v12m0 0 4-4m-4 4-4-4M4 20h16",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  message: "M4 5h16v11H9l-5 4zM8 9h8m-8 3h5",
  settings:
    "M4 7h9m5 0h2M4 17h2m5 0h9M18 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm-7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
  tag: "M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM7.5 7.5h.01",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  sparkle:
    "M12 2c.9 5.2 4.8 9.1 10 10-5.2.9-9.1 4.8-10 10C11.1 16.8 7.2 12.9 2 12c5.2-.9 9.1-4.8 10-10Z",
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icon({ name, size = 20 }: { name: NombreIcono; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "more" ? 3 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d={TRAZOS[name]} />
    </svg>
  );
}
