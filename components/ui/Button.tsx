import type { ComponentPropsWithRef } from "react";
import { classNames } from "@/lib/classNames";
import styles from "./Button.module.css";

interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: "plain" | "primary";
}

export function Button({ variant = "plain", type = "button", className, ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={classNames(styles.button, variant === "primary" && styles.primary, className)}
      {...props}
    />
  );
}

interface CloseButtonProps extends Omit<ComponentPropsWithRef<"button">, "children"> {
  onClick: () => void;
}

export function CloseButton({ className, ...props }: CloseButtonProps) {
  return (
    <button type="button" aria-label="Close" className={classNames(styles.button, styles.close, className)} {...props}>
      ✕
    </button>
  );
}
