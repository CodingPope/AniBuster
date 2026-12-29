import { useCallback, useEffect, useRef } from "react";

class FlowCancelled extends Error {}

/** Awaits one part of a flow, and stops the flow there if it was cancelled meanwhile. */
export type Step = <T>(work: Promise<T>) => Promise<T>;

/**
 * Runs long animated sequences one at a time. Starting a new flow, cancelling,
 * or leaving the page stops the current one at its next step.
 */
export function useFlow() {
  const currentId = useRef(0);
  const busy = useRef(false);

  const cancel = useCallback(() => {
    currentId.current += 1;
    busy.current = false;
  }, []);

  /** Resolves to false if the flow was cancelled before it finished. */
  const run = useCallback(async (flow: (step: Step) => Promise<void>): Promise<boolean> => {
    const id = ++currentId.current;
    busy.current = true;

    const step: Step = async (work) => {
      const result = await work;
      if (id !== currentId.current) throw new FlowCancelled();
      return result;
    };

    try {
      await flow(step);
      return true;
    } catch (error) {
      if (error instanceof FlowCancelled) return false;
      throw error;
    } finally {
      if (id === currentId.current) busy.current = false;
    }
  }, []);

  const isBusy = useCallback(() => busy.current, []);

  useEffect(() => cancel, [cancel]);

  return { run, cancel, isBusy };
}
