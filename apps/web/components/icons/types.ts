/**
 * Shared types for cute icon components
 * All icons follow consistent props interface for easy composition
 */

export interface IconProps {
  /** Additional CSS classes */
  className?: string;
  /** Icon size in pixels (default: 16 via w-4 h-4) */
  size?: number;
}

/**
 * Base icon component type
 */
export type IconComponent = React.FC<IconProps>;
