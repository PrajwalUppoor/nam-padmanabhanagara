declare module "@cursor/sdk" {
  export const Agent: {
    prompt: (prompt: string, opts: Record<string, unknown>) => Promise<unknown>;
    create: (opts: Record<string, unknown>) => Promise<unknown>;
  };
}
