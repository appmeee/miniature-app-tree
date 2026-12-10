import type { SVGProps } from "react";
import { cn } from "@/lib/utils";
import type { IconProps } from "./types";

type IconSvgProps = Pick<
  SVGProps<SVGSVGElement>,
  "className" | "width" | "height" | "role" | "aria-hidden" | "aria-label"
>;

interface IconDefaults {
  baseClassName?: string;
  sizeClassName?: string;
  size?: number;
  label?: string;
}

export function iconSvgProps(
  { className, size, title, "aria-label": ariaLabel }: IconProps,
  defaults: IconDefaults = {},
): IconSvgProps {
  const label = ariaLabel ?? title ?? defaults.label;
  const dimension = size ?? defaults.size;
  const sizeClassName = size === undefined ? defaults.sizeClassName : undefined;
  return {
    className:
      cn(defaults.baseClassName, sizeClassName, className) || undefined,
    width: dimension,
    height: dimension,
    ...(label
      ? { role: "img", "aria-label": label }
      : { "aria-hidden": true }),
  };
}

export const cuteIconProps = (props: IconProps): IconSvgProps =>
  iconSvgProps(props, { sizeClassName: "w-4 h-4" });
