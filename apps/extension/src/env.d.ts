declare function defineBackground(callback: () => void): unknown;
declare function defineContentScript(config: { matches: string[]; runAt?: string; main: () => void }): unknown;
