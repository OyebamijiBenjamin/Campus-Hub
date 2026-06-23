declare module "@vitejs/plugin-react-swc" {
  import type { PluginOption } from "vite";

  export interface Options {
    jsxImportSource?: string;
    plugins?: unknown[][];
    tsDecorators?: boolean;
    devTarget?: string;
    parserConfig?: unknown;
    useAtYourOwnRisk_mutateSwcOptions?: (options: unknown) => void;
  }

  export default function react(options?: Options): PluginOption;
}
