import { cn } from "cn";

/**
 * ブラウザ標準の select。
 * Radix の Select などの浮かせて出す部品は、transform: scale() で縮小した枠の中では位置がずれるので使わない。
 */
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-8 rounded-md border border-input bg-white px-2 text-sm text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-600",
        className,
      )}
      {...props}
    />
  );
}
