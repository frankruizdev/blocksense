export const registered: Array<{ name: string; settings: unknown }> = [];

export function registerPlugin(name: string, settings: unknown) {
  registered.push({ name, settings });
}
