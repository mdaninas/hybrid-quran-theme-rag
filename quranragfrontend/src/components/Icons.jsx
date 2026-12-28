function IconBase({ children, size = 20, className = "", ...props }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      {...props}
    >
      {children}
    </svg>
  );
}

const strokeProps = {
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 1.8,
};

export function SendIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
    </IconBase>
  );
}

export function ArrowIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M5 12h14M13 6l6 6-6 6" />
    </IconBase>
  );
}

export function PlusIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M12 5v14M5 12h14" />
    </IconBase>
  );
}

export function MinusIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M5 12h14" />
    </IconBase>
  );
}

export function MenuIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M4 8h16M4 16h10" />
    </IconBase>
  );
}

export function CloseIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="m6 6 12 12M18 6 6 18" />
    </IconBase>
  );
}

export function ExpandIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M9 4H4v5M15 20h5v-5M4 4l6 6M20 20l-6-6" />
    </IconBase>
  );
}

export function CopyIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M11.5 9h6A2.5 2.5 0 0 1 20 11.5v6a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 9 17.5v-6A2.5 2.5 0 0 1 11.5 9ZM5.2 15A1.7 1.7 0 0 1 4 13.4V6a2 2 0 0 1 2-2h7.4A1.7 1.7 0 0 1 15 5.2" />
    </IconBase>
  );
}

export function BookIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M12 6.5C10 5 7.5 4.5 4 4.5v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-14c-3.5 0-6 .5-8 2ZM12 6.5v14" />
    </IconBase>
  );
}

export function MapIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M14.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM8.5 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM20.5 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM10.8 8.3l-3.6 7.4M13.2 8.3l3.6 7.4" />
    </IconBase>
  );
}

export function LogOutIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M14 8l4 4-4 4M18 12H8" />
    </IconBase>
  );
}

export function ChevronIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="m9 6 6 6-6 6" />
    </IconBase>
  );
}

export function CheckIcon(props) {
  return (
    <IconBase {...props}>
      <path {...strokeProps} d="m5 12.5 4.5 4.5L19 7.5" />
    </IconBase>
  );
}

/** Eight-pointed star (khatam) with an open centre; the app's mark. */
export function Logo({ size = 26 }) {
  return (
    <svg aria-hidden="true" className="logo" height={size} viewBox="0 0 80 80" width={size}>
      <path d="M80 40 68.28 51.72V68.28H51.72L40 80 28.28 68.28H11.72V51.72L0 40 11.72 28.28V11.72H28.28L40 0 51.72 11.72H68.28V28.28Z" />
      <circle cx="40" cy="40" r="13" />
    </svg>
  );
}
