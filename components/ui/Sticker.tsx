import { classNames } from "@/lib/classNames";
import styles from "./Sticker.module.css";

export function Sticker({ className, children }: { className?: string; children: string }) {
  return <span className={classNames(styles.sticker, className)}><span>{children}</span></span>;
}
