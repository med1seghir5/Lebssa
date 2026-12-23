/**
 * Titre de section. Comme chez Icebug, aucun mot n'est coloré ni mis en
 * italique : le titre garde sa grotesque semi-bold d'un seul tenant.
 */
export function AccentTitle({
  text,
  className,
}: {
  text: string;
  accent?: string;
  className?: string;
  accentClassName?: string;
}) {
  return <span className={className}>{text}</span>;
}
