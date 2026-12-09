export interface IOSWebViewProps {
  html: string;
  command: { revision: number; value: string };
  onMessage(message: string): void;
  onError(message: string): void;
}

export function IOSWebView(_props: IOSWebViewProps) {
  return null;
}
