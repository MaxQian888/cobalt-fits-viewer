/**
 * Astrometry.net UI Hook
 * 封装 store + service 交互，提供给页面组件使用
 */

import { useCallback, useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import * as Crypto from "expo-crypto";
import { useAstrometryStore } from "../../stores/processing/useAstrometryStore";
import { useFitsStore } from "../../stores/files/useFitsStore";
import * as service from "../../lib/astrometry/astrometryService";
import * as clientApi from "../../lib/astrometry/astrometryClient";
import * as Haptics from "expo-haptics";
import { useHapticFeedback } from "../common/useHapticFeedback";
import type { AstrometryJob, AstrometryJobSourceType } from "../../lib/astrometry/types";
import { LOG_TAGS, Logger } from "../../lib/logger";

function generateId(): string {
  return Crypto.randomUUID();
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\/.+/i.test(value.trim());
}

function inferJobSourceType(job: AstrometryJob): AstrometryJobSourceType | null {
  if (job.sourceType) return job.sourceType;
  if (job.fileId) return "fits";
  if (job.sourceUri) return isHttpUrl(job.sourceUri) ? "url" : "imageUri";
  return null;
}

function isJobInFlight(job: AstrometryJob): boolean {
  return job.status === "uploading" || job.status === "submitted" || job.status === "solving";
}

export function useAstrometry() {
  const processingRef = useRef(false);
  const haptics = useHapticFeedback();
  const onJobUpdateRef = useRef<(jobId: string, updates: Partial<AstrometryJob>) => void>(() => {
    // Intentionally no-op until the real callback is assigned.
  });
  const lastTimestampRef = useRef(0);
  const getMonotonicTimestamp = useCallback(() => {
    // `Date.now()` can return the same value for multiple rapid submissions (batch submit),
    // which would break FIFO ordering when sorting by `createdAt`.
    const now = Date.now();
    const next = Math.max(now, lastTimestampRef.current + 1);
    lastTimestampRef.current = next;
    return next;
  }, []);

  const { config, jobs } = useAstrometryStore(
    useShallow((s) => ({ config: s.config, jobs: s.jobs })),
  );

  const addJob = useAstrometryStore((s) => s.addJob);
  const updateJob = useAstrometryStore((s) => s.updateJob);
  const removeJob = useAstrometryStore((s) => s.removeJob);
  const clearCompletedJobs = useAstrometryStore((s) => s.clearCompletedJobs);
  const getActiveJobs = useAstrometryStore((s) => s.getActiveJobs);
  const getCompletedJobs = useAstrometryStore((s) => s.getCompletedJobs);
  const getFailedJobs = useAstrometryStore((s) => s.getFailedJobs);
  const setConfig = useAstrometryStore((s) => s.setConfig);

  const getFile = useFitsStore((s) => s.getFileById);

  // Dispatch `pending` jobs until concurrency capacity is full.
  const dispatchPendingJobs = useCallback(() => {
    if (processingRef.current) return;
    processingRef.current = true;

    try {
      const state = useAstrometryStore.getState();
      const currentConfig = state.config;
      const currentJobs = state.jobs;

      // `config.apiKey` is a marker (actual key is in SecureStore). If missing, keep pending jobs.
      if (!currentConfig.apiKey) return;

      const maxConcurrent = Math.max(1, currentConfig.maxConcurrent || 1);
      const inFlightCount = currentJobs.filter(isJobInFlight).length;
      let availableSlots = maxConcurrent - inFlightCount;
      if (availableSlots <= 0) return;

      const pendingJobs = currentJobs
        .filter((j) => j.status === "pending")
        .slice()
        .sort((a, b) => a.createdAt - b.createdAt);

      for (const job of pendingJobs) {
        if (availableSlots <= 0) break;

        const sourceType = inferJobSourceType(job);
        if (!sourceType) {
          updateJob(job.id, {
            status: "failure",
            error: "Missing job source. Please re-submit this job.",
            progress: 100,
          });
          continue;
        }

        if (sourceType === "fits") {
          if (!job.fileId) {
            updateJob(job.id, {
              status: "failure",
              error: "Missing file reference for this job.",
              progress: 100,
            });
            continue;
          }
          const file = useFitsStore.getState().getFileById(job.fileId);
          if (!file) {
            updateJob(job.id, { status: "failure", error: "File not found", progress: 100 });
            continue;
          }

          // Mark as started before invoking service to prevent double-dispatch.
          updateJob(job.id, {
            status: "uploading",
            progress: 0,
            error: undefined,
            submissionId: undefined,
            jobId: undefined,
            result: undefined,
          });
          service.solveFile(job.id, file.filepath, currentConfig, onJobUpdateRef.current);
          availableSlots--;
          continue;
        }

        const uri = job.sourceUri?.trim();
        if (!uri) {
          updateJob(job.id, {
            status: "failure",
            error: "Missing job source URI. Please re-submit this job.",
            progress: 100,
          });
          continue;
        }

        if (sourceType === "url") {
          if (!isHttpUrl(uri)) {
            updateJob(job.id, { status: "failure", error: "Invalid image URL.", progress: 100 });
            continue;
          }

          updateJob(job.id, {
            status: "uploading",
            progress: 0,
            error: undefined,
            submissionId: undefined,
            jobId: undefined,
            result: undefined,
          });
          service.solveUrl(job.id, uri, currentConfig, onJobUpdateRef.current);
          availableSlots--;
          continue;
        }

        // Local image URI (or other file-like URI)
        updateJob(job.id, {
          status: "uploading",
          progress: 0,
          error: undefined,
          submissionId: undefined,
          jobId: undefined,
          result: undefined,
        });
        service.solveFile(job.id, uri, currentConfig, onJobUpdateRef.current);
        availableSlots--;
      }
    } finally {
      processingRef.current = false;
    }
  }, [updateJob]);

  // 任务更新回调
  const onJobUpdate = useCallback(
    (jobId: string, updates: Partial<AstrometryJob>) => {
      updateJob(jobId, updates);

      // Only dispatch on terminal state transitions to avoid churn from progress updates.
      if (
        updates.status === "success" ||
        updates.status === "failure" ||
        updates.status === "cancelled"
      ) {
        dispatchPendingJobs();
      }
    },
    [dispatchPendingJobs, updateJob],
  );
  onJobUpdateRef.current = onJobUpdate;

  // Start/resume pending work on mount and when concurrency/API key settings change.
  useEffect(() => {
    dispatchPendingJobs();
  }, [dispatchPendingJobs, config.apiKey, config.maxConcurrent]);

  // 提交 FITS 文件
  const submitFile = useCallback(
    (fileId: string) => {
      const file = getFile(fileId);
      if (!file) return null;

      const now = getMonotonicTimestamp();
      const job: AstrometryJob = {
        id: generateId(),
        fileId,
        sourceType: "fits",
        fileName: file.filename,
        thumbnailUri: file.thumbnailUri,
        status: "pending",
        progress: 0,
        createdAt: now,
        updatedAt: now,
      };

      addJob(job);
      dispatchPendingJobs();

      return job.id;
    },
    [getFile, addJob, dispatchPendingJobs, getMonotonicTimestamp],
  );

  // 提交图片 URI
  const submitImage = useCallback(
    (uri: string, fileName: string) => {
      const now = getMonotonicTimestamp();
      const job: AstrometryJob = {
        id: generateId(),
        sourceType: "imageUri",
        sourceUri: uri,
        fileName,
        status: "pending",
        progress: 0,
        createdAt: now,
        updatedAt: now,
      };

      addJob(job);
      dispatchPendingJobs();

      return job.id;
    },
    [addJob, dispatchPendingJobs, getMonotonicTimestamp],
  );

  // 通过 URL 提交
  const submitUrl = useCallback(
    (imageUrl: string, fileName: string) => {
      const now = getMonotonicTimestamp();
      const job: AstrometryJob = {
        id: generateId(),
        sourceType: "url",
        sourceUri: imageUrl,
        fileName,
        status: "pending",
        progress: 0,
        createdAt: now,
        updatedAt: now,
      };

      addJob(job);
      dispatchPendingJobs();

      return job.id;
    },
    [addJob, dispatchPendingJobs, getMonotonicTimestamp],
  );

  // 取消任务
  const cancelJob = useCallback(
    (jobId: string) => {
      service.cancelJob(jobId);
      updateJob(jobId, { status: "cancelled", progress: 0 });
    },
    [updateJob],
  );

  // 重试失败任务
  const retryJob = useCallback(
    (jobId: string) => {
      const job = useAstrometryStore.getState().getJobById(jobId);
      if (!job) return;

      updateJob(jobId, {
        status: "pending",
        progress: 0,
        error: undefined,
        submissionId: undefined,
        jobId: undefined,
        result: undefined,
      });

      dispatchPendingJobs();
    },
    [dispatchPendingJobs, updateJob],
  );

  // 测试连接
  const testConnection = useCallback(async (): Promise<boolean> => {
    const apiKey = await clientApi.getApiKey();
    if (!apiKey) return false;

    const currentConfig = useAstrometryStore.getState().config;
    const serverUrl = service.getServerUrl(currentConfig);
    return clientApi.testConnection(apiKey, serverUrl);
  }, []);

  // 保存 API Key
  const saveApiKey = useCallback(
    async (key: string) => {
      await clientApi.saveApiKey(key);
      setConfig({ apiKey: key ? "configured" : "" });
      service.clearSession();
    },
    [setConfig],
  );

  // 自动恢复：应用重启后将中断的 uploading/submitted/solving 任务标记为 pending 并重新入队
  const resumedRef = useRef(false);
  useEffect(() => {
    if (resumedRef.current) return;
    resumedRef.current = true;

    const staleJobs = useAstrometryStore
      .getState()
      .jobs.filter(
        (j) => j.status === "uploading" || j.status === "submitted" || j.status === "solving",
      );

    if (staleJobs.length === 0) return;

    Logger.info(LOG_TAGS.useAstrometry, `Resuming ${staleJobs.length} interrupted jobs`);
    for (const j of staleJobs) {
      updateJob(j.id, {
        status: "pending",
        progress: 0,
        error: undefined,
        submissionId: undefined,
        jobId: undefined,
        result: undefined,
      });
    }

    dispatchPendingJobs();
  }, [dispatchPendingJobs, updateJob]);

  // 批量提交多个 FITS 文件
  const submitBatch = useCallback(
    (fileIds: string[]) => {
      const jobIds: string[] = [];
      for (const fileId of fileIds) {
        const file = useFitsStore.getState().getFileById(fileId);
        if (!file) continue;

        const now = getMonotonicTimestamp();
        const job: AstrometryJob = {
          id: generateId(),
          fileId,
          sourceType: "fits",
          fileName: file.filename,
          thumbnailUri: file.thumbnailUri,
          status: "pending",
          progress: 0,
          createdAt: now,
          updatedAt: now,
        };

        addJob(job);
        jobIds.push(job.id);
      }

      // 启动队列处理
      dispatchPendingJobs();
      if (jobIds.length > 0) {
        haptics.notify(Haptics.NotificationFeedbackType.Success);
      }

      return jobIds;
    },
    [addJob, dispatchPendingJobs, getMonotonicTimestamp, haptics],
  );

  // 取消所有活跃任务
  const cancelAllJobs = useCallback(() => {
    service.cancelAllJobs();
    const active = useAstrometryStore.getState().getActiveJobs();
    for (const j of active) {
      updateJob(j.id, { status: "cancelled", progress: 0 });
    }
  }, [updateJob]);

  // 派生状态
  const activeJobs = getActiveJobs();
  const completedJobs = getCompletedJobs();
  const failedJobs = getFailedJobs();
  const isProcessing = activeJobs.length > 0;

  return {
    // 状态
    config,
    jobs,
    activeJobs,
    completedJobs,
    failedJobs,
    isProcessing,

    // 操作
    submitFile,
    submitImage,
    submitUrl,
    submitBatch,
    cancelJob,
    cancelAllJobs,
    retryJob,
    removeJob,
    clearCompletedJobs,
    testConnection,
    saveApiKey,
    setConfig,
  };
}
