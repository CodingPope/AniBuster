import type { ReactNode } from "react";
import { classNames } from "@/lib/classNames";
import styles from "./Sign.module.css";

interface SignProps {
  fixing: "hung" | "screwed";
  className?: string;
  children: ReactNode;
}

/** A painted store sign for a heading and one line of text. */
export function Sign({ fixing, className, children }: SignProps) {
  return <div className={classNames(styles.sign, styles[fixing], className)}>{children}</div>;
}
