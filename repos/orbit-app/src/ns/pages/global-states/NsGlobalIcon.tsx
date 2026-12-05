import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import Svg, { Path } from "../../../components/ui/svg";

const paths = {
  alert: "M12 4 2.8 19.5h18.4ZM12 10v4.5M12 17.3v.2",
  trash: "M4 7h16M10 7V4.5h4V7M6.5 7l1 13h9l1-13",
  wifioff: "M3 3l18 18M8.6 16.3a5 5 0 0 1 6.8 0M5.2 12.7a10 10 0 0 1 4-2.3M18.8 12.7a10 10 0 0 0-2.4-1.7M2.2 9.2a15 15 0 0 1 4.2-2.7M21.8 9.2a15 15 0 0 0-10.6-3.9M12 19.6v.2",
} as const;

export function NsGlobalIcon({ name, size, color }: { name: IconName; size: number; color: string }) {
  if (name === "alert" || name === "trash" || name === "wifioff") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
        <Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return <Icon name={name} size={size as IconSize} color={color} />;
}
