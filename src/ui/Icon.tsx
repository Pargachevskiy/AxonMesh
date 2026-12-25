import type { CSSProperties } from 'react';

export type MaterialIconName =
  | 'ac_unit'
  | 'arrow_back'
  | 'arrow_forward'
  | 'biotech'
  | 'cancel'
  | 'check_circle'
  | 'chevron_left'
  | 'chevron_right'
  | 'close'
  | 'electric_bolt'
  | 'expand_more'
  | 'format_size'
  | 'help'
  | 'hub'
  | 'label'
  | 'layers'
  | 'lightbulb'
  | 'local_cafe'
  | 'menu_book'
  | 'monitoring'
  | 'my_location'
  | 'neurology'
  | 'pause'
  | 'play_arrow'
  | 'restart_alt'
  | 'science'
  | 'shield'
  | 'skip_next'
  | 'tune'
  | 'visibility';

interface IconProps {
  name: MaterialIconName;
  size?: 14 | 16 | 18 | 20 | 22;
  filled?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Google Material Symbols Rounded icon component.
 * Uses optical-size-tuned variable font axes for crisp 16-22px UI rendering.
 */
export function Icon({
  name,
  size = 18,
  filled = false,
  className = '',
  style,
}: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-rounded shrink-0 ${filled ? 'is-filled' : ''} ${className}`}
      style={{
        fontSize: `${size}px`,
        width: `${size}px`,
        height: `${size}px`,
        ...style,
      }}
    >
      {name}
    </span>
  );
}
