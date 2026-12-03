"use client";

// 读取中约定：卡片外框、标题、固定按钮永远照常渲染；只有数据槽在数据没到时换成 NsBone。
// 骨架复用真实元素的类名与排版；w/h/r 由调用处按真实数据槽尺寸传入，不另造骨架版面。
import type { CSSProperties } from "react";

export function NsBone({ w, h, r = 6 }: { w: CSSProperties["width"]; h: CSSProperties["height"]; r?: CSSProperties["borderRadius"] }) {
  return <span aria-hidden="true" className="bone" style={{ display: "inline-block", verticalAlign: "middle", width: w, height: h, borderRadius: r, maxWidth: "100%" }} />;
}
