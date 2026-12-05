import type { globalStatesNs as ja } from "../ja/globalStatesNs";

export const globalStatesNs: Record<keyof typeof ja, string> = {
  "globalStatesNs.offline": "离线 · 恢复连接后会同步更改",
  "globalStatesNs.pending": "待同步{n}项",
  "globalStatesNs.synced": "已同步",
  "globalStatesNs.sample": "正在显示示例 · 人物和数字均为虚构",
  "globalStatesNs.guide": "开始引导",
  "globalStatesNs.version": "有新版本",
  "globalStatesNs.versionBody": "如有正在编辑的内容，请先确认再重新加载。",
  "globalStatesNs.reload": "重新加载",
  "globalStatesNs.slow": "加载用时较长",
  "globalStatesNs.notificationFailed": "无法加载通知",
  "globalStatesNs.failureBody": "请检查网络连接后重试。",
  "globalStatesNs.notFound": "找不到此页面",
  "globalStatesNs.notFoundBody": "链接可能已失效，或网址有误。",
  "globalStatesNs.error": "无法显示此页面",
  "globalStatesNs.errorBody": "数据已保留。请重试。",
  "globalStatesNs.needsNetwork": "此页面需要联网",
  "globalStatesNs.home": "返回首页",
  "globalStatesNs.editHome": "编辑首页",
  "globalStatesNs.offlineMessage": "离线时无法发送，消息内容已保留。",
};
