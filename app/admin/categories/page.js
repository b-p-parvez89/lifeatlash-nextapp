import CategoryManager from "@/components/CategoryManager";

export default function CategoriesPage() {
  return <main className="content">
    <h1 className="page-title">Categories</h1>
    <p className="muted">Create categories with names in every supported language and an image.</p>
    <CategoryManager />
  </main>;
}
