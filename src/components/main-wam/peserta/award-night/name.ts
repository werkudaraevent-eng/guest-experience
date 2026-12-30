/** The name's size steps down so that a long one keeps to two lines. */
export const longName = (name: string) => (name.length > 26 ? "2" : name.length > 15 ? "1" : undefined);
