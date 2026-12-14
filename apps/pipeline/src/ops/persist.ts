import { withState } from "@pe/state";

export type Persist = (message: string, mutate: (stateDir: string) => Promise<void>) => Promise<void>;

/** push=false mutates the local state dir directly; push=true goes through the CAS state-branch writer. */
export function makePersist(stateDir: string, push: boolean): Persist {
  if (!push) return async (_message, mutate) => mutate(stateDir);
  return async (message, mutate) => {
    await withState(stateDir, message, mutate);
  };
}
