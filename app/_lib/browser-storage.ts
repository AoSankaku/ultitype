// Browser storage is optional: private settings and quotas can deny even property access.
const storageMutationQueues = new Map<string, Promise<void>>();

type BrowserLockManager = {
  request<T>(name: string, callback: () => T | Promise<T>): Promise<T>;
};

export function runWithLocalStorageLock<T>(key: string, operation: () => T | Promise<T>) {
  let started = false;
  try {
    const locks = typeof navigator === "undefined"
      ? undefined
      : (navigator as Navigator & { locks?: BrowserLockManager }).locks;
    if (locks) {
      return locks.request(`ultitype:${key}`, () => {
        started = true;
        return operation();
      }).catch((error) => {
        if (started) throw error;
        return runWithLocalStorageQueue(key, operation);
      });
    }
  } catch (error) {
    if (started) return Promise.reject(error);
  }

  return runWithLocalStorageQueue(key, operation);
}

function runWithLocalStorageQueue<T>(key: string, operation: () => T | Promise<T>) {
  const previous = storageMutationQueues.get(key);
  if (!previous) {
    try {
      const immediate = operation();
      if (!immediate || typeof (immediate as PromiseLike<T>).then !== "function") {
        return Promise.resolve(immediate as T);
      }

      const result = Promise.resolve(immediate);
      queueLocalStorageMutation(key, result);
      return result;
    } catch (error) {
      return Promise.reject(error);
    }
  }

  const result = previous.then(operation);
  queueLocalStorageMutation(key, result);
  return result;
}

function queueLocalStorageMutation<T>(key: string, result: Promise<T>) {
  const queueTail = result.then(() => undefined, () => undefined);
  storageMutationQueues.set(key, queueTail);
  void queueTail.then(() => {
    if (storageMutationQueues.get(key) === queueTail) {
      storageMutationQueues.delete(key);
    }
  });
}

export function getBrowserLocalStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readLocalStorageItem(key: string): string | null {
  try {
    return getBrowserLocalStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeLocalStorageItem(key: string, value: string): boolean {
  try {
    const storage = getBrowserLocalStorage();
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeLocalStorageItems(shouldRemove: (key: string) => boolean): boolean {
  try {
    const storage = getBrowserLocalStorage();
    if (!storage) return false;
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      if (key !== null && shouldRemove(key)) storage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}
