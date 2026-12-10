export interface IconProps {
  className?: string;
  size?: number;
  title?: string;
  "aria-label"?: string;
}

export type IconComponent = React.FC<IconProps>;
