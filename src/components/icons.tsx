const line = {
  viewBox: "0 0 24 24",
  width: 22,
  height: 22,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export const CameraIcon = () => (
  <svg {...line}>
    <path d="M5.5 7.5h2L9 5.4h6l1.5 2.1h2A2.5 2.5 0 0 1 21 10v6.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5V10a2.5 2.5 0 0 1 2.5-2.5z" />
    <circle cx="12" cy="13" r="3.4" />
  </svg>
);
export const SendIcon = () => (
  <svg {...line} strokeWidth={2.4}>
    <path d="M12 19V5.5M6 11.2l6-6 6 6" />
  </svg>
);
export const ComposeIcon = () => (
  <svg {...line} width={20} height={20}>
    <path d="M19 13v4.5a2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 4 17.5v-10A2.5 2.5 0 0 1 6.5 5H11M18.2 3.8a1.5 1.5 0 0 1 2.1 2.1L12.6 13.6l-3 .8.8-3z" />
  </svg>
);
export const CheckIcon = () => (
  <svg {...line} width={14} height={14} strokeWidth={3}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
