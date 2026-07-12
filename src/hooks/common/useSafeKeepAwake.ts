import { useEffect, useId } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

/**
 * expo-keep-awake 的 useKeepAwake 不捕获 activate/deactivate 的 Promise 拒绝；
 * 当 activity 尚不可用（导航转场、锁屏启动、被系统选择器遮挡）时原生端会拒绝，
 * 表现为全局 "Uncaught (in promise) ExpoKeepAwake.activate" 错误。
 * 屏幕常亮是尽力而为的能力，失败可安全忽略。
 */
export function useSafeKeepAwake(): void {
  const tag = useId();

  useEffect(() => {
    activateKeepAwakeAsync(tag).catch(() => {});
    return () => {
      deactivateKeepAwake(tag).catch(() => {});
    };
  }, [tag]);
}
