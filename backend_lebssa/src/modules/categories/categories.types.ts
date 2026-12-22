// Catalog — types du module categories.
export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  isVisible: boolean;
  position: number;
}
