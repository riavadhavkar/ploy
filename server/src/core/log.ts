export type Log = { info: (m: string) => void; warn: (m: string) => void; error: (m: string) => void };

export let log: Log = {
  info: (m) => console.log(m),
  warn: (m) => console.warn(m),
  error: (m) => console.error(m),
};

export function setLog(l: Log) {
  log = l;
}
