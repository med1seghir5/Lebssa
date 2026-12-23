import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonClassName, type ButtonSize, type ButtonVariant } from "./button";

export interface LinkButtonProps extends Omit<ComponentProps<typeof Link>, "href"> {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** Lien qui emprunte l'apparence d'un bouton (l'`href` doit déjà inclure la langue). */
export function LinkButton({ href, variant, size, className, ...rest }: LinkButtonProps) {
  return <Link href={href} className={buttonClassName({ variant, size, className })} {...rest} />;
}
