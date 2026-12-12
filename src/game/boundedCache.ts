// FIFO eviction with a fixed ring: restarting Map.keys() for every eviction
// repeatedly walks deleted entries in long exploration sessions.
export class BoundedCache<K, V> {
  private readonly entries = new Map<K, V>();
  private readonly keys: K[] = [];
  private cursor = 0;

  constructor(private readonly capacity: number) {
    if (!Number.isSafeInteger(capacity) || capacity < 1) throw new Error('Cache capacity must be a positive integer');
  }

  get size() { return this.entries.size; }
  get(key: K) { return this.entries.get(key); }

  set(key: K, value: V) {
    if (!this.entries.has(key)) {
      if (this.keys.length < this.capacity) this.keys.push(key);
      else {
        this.entries.delete(this.keys[this.cursor]);
        this.keys[this.cursor] = key;
        this.cursor = (this.cursor + 1) % this.capacity;
      }
    }
    this.entries.set(key, value);
  }
}
