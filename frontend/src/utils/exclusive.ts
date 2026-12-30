// Only the site can be open twice at once (exclusive.web.ts); the phone has one app.
export const exclusively = <T,>(_name: string, work: () => Promise<T>): Promise<T> => work();
