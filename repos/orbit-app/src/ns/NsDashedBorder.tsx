// 设计稿「border: 1px dashed」+ 圆角的 App 画法：按 Chrome 的点划排布（css-dashed-border.ts）用 SVG 画，
// 盖在一个保留同宽透明边框的 View 上（布局不变）。iOS 原生 dashed 是 3pt/3pt、起点不同，和设计稿错开 4–5 设备像素。
import { useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, { ClipPath, Defs, Path } from "react-native-svg";

import { cssDashedRoundRect } from "./css-dashed-border";

let clipSeq = 0;

/**
 * 放进带 `borderWidth: width, borderColor: "transparent", borderRadius: radius` 的容器里作为第一个子元素（绝对定位盖满边框盒）。
 * 圆角 0 或太小画不出点划时退回 iOS 原生 dashed 边（同一位置）。
 */
export function NsDashedBorder({ radius, color, width = 1 }: { radius: number; color: string; width?: number }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [clipId] = useState(() => `nsdash${++clipSeq}`);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setSize((old) => (old && old.w === w && old.h === h ? old : { w, h }));
  };
  const geo = size ? cssDashedRoundRect(size.w, size.h, radius, width) : null;
  return (
    <View pointerEvents="none" onLayout={onLayout} style={[StyleSheet.absoluteFill, { top: -width, left: -width, right: -width, bottom: -width }]}>
      {size && geo ? (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <ClipPath id={clipId}>
              <Path d={geo.outline} />
            </ClipPath>
          </Defs>
          {geo.segments.map((sg, i) => (
            <Path key={i} d={sg.d} fill="none" stroke={color} strokeWidth={width * 2} strokeDasharray={[geo.dash, geo.gap]} strokeDashoffset={sg.offset} clipPath={`url(#${clipId})`} />
          ))}
        </Svg>
      ) : size ? (
        <View style={{ flex: 1, borderRadius: radius, borderWidth: width, borderStyle: "dashed", borderColor: color }} />
      ) : null}
    </View>
  );
}
