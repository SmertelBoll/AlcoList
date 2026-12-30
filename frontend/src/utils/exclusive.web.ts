// Runs the work in one tab of the site at a time; the others wait for their turn.
export const exclusively = <T,>(name: string, work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request(`alcolist.${name}`, work) as Promise<T>) : work();
