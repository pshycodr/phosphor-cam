export interface Pending<T> {
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

/** A map of in-flight request ids to their promise handlers. */
export class PendingRequests<T> {
  private map = new Map<number, Pending<T>>();

  add(id: number, pending: Pending<T>) {
    this.map.set(id, pending);
  }

  settle(id: number, value: T) {
    const pending = this.map.get(id);
    this.map.delete(id);
    pending?.resolve(value);
  }

  reject(id: number, error: Error) {
    const pending = this.map.get(id);
    this.map.delete(id);
    pending?.reject(error);
  }

  rejectAll(error: Error) {
    this.map.forEach((pending) => pending.reject(error));
    this.map.clear();
  }
}

/** A map of in-flight request ids that resolve without a value. */
export class PendingSignals {
  private map = new Map<number, () => void>();

  add(id: number, resolve: () => void) {
    this.map.set(id, resolve);
  }

  settle(id: number) {
    const resolve = this.map.get(id);
    this.map.delete(id);
    resolve?.();
  }

  resolveAll() {
    this.map.forEach((resolve) => resolve());
    this.map.clear();
  }
}
