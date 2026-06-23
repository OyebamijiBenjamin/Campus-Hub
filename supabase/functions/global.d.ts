declare global {
  const Deno: {
    serve(handler: (req: Request) => Promise<Response>): void;
    env: {
      get(key: string): string | undefined;
    };
  };
}
export {};
