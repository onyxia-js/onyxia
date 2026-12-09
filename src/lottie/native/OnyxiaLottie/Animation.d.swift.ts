import type { ComponentType } from "react";
import type { InlineStyle } from "one/style";

export declare const OnyxiaAnimation: ComponentType<{
  style?: InlineStyle;
  json: string;
  command: string;
  onReady(duration: number): void;
  onProgress(progress: number): void;
  onEnded(): void;
  onFailure(message: string): void;
}>;
