"use client";

import { useEffect, useRef, useState } from "react";

const languageFields = [
  ["en", "English"], ["bn", "বাংলা (Bangla)"], ["ar", "العربية (Arabic)"],
  ["fr", "Français (French)"], ["hi", "हिन्दी (Hindi)"], ["es", "Español (Spanish)"],
  ["zh", "中文 (Chinese)"], ["pt", "Português (Portuguese)"],
];
const emptyCategory = () => ({
  name: Object.fromEntries(languageFields.map(([code]) => [code, ""])),
  group: "main",
  imageUrl: "",
  audioUrl: "",
  videoUrl: "",
  imageSourceUrl: "",
  imageCredit: "",
  imageLicense: "",
});

export default function CategoryManager() {
  const [categories, setCategories] = useState([]);
  const [imageDrafts, setImageDrafts] = useState({});
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [form, setForm] = useState(emptyCategory());
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState("");
  const [message, setMessage] = useState("");
  const [translationBusy, setTranslationBusy] = useState(false);
  const [translationMessage, setTranslationMessage] = useState("");
  const translationTimer = useRef(null);
  const translationController = useRef(null);

  async function loadCategories() {
    setLoading(true);
    try {
      const response = await fetch("/api/categories");
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not load categories.");
      setCategories(result.categories || []);
      setImageDrafts(Object.fromEntries((result.categories || []).map((category) => [category._id, category.imageUrl || ""])));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCategories();
    return () => {
      clearTimeout(translationTimer.current);
      translationController.current?.abort();
    };
  }, []);

  async function translateCategoryName(value = form.name.en) {
    clearTimeout(translationTimer.current);
    translationController.current?.abort();
    if (!value.trim()) {
      setTranslationMessage("Enter the English category name first.");
      return;
    }
    const controller = new AbortController();
    translationController.current = controller;
    setTranslationBusy(true);
    setTranslationMessage("Translating category name…");
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: value }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Translation failed.");
      if (translationController.current !== controller) return;
      setForm((current) => ({ ...current, name: { ...current.name, ...result.translations, en: current.name.en } }));
      setTranslationMessage("Translations are ready. You can edit each language.");
    } catch (error) {
      if (error.name !== "AbortError" && translationController.current === controller) setTranslationMessage(error.message);
    } finally {
      if (translationController.current === controller) {
        translationController.current = null;
        setTranslationBusy(false);
      }
    }
  }

  function changeEnglishName(value) {
    setForm((current) => ({ ...current, name: { ...current.name, en: value } }));
    clearTimeout(translationTimer.current);
    translationController.current?.abort();
    translationController.current = null;
    setTranslationBusy(false);
    if (!value.trim()) {
      setTranslationMessage("");
      return;
    }
    translationTimer.current = setTimeout(() => translateCategoryName(value), 1400);
  }

  async function saveCategory(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(editingId ? `/api/categories/${editingId}` : "/api/categories", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not save category.");
      setForm(emptyCategory());
      setEditingId(null);
      setMessage("Category saved.");
      await loadCategories();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function uploadCategoryMedia(file, mediaType) {
    if (!file) return;
    setUploading(mediaType);
    setMessage(`Uploading ${mediaType}…`);
    try {
      const payload = new FormData();
      payload.append("file", file);
      payload.append("mediaType", mediaType);
      const response = await fetch("/api/media/upload", { method: "POST", body: payload });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || `Could not upload ${mediaType}.`);
      const field = mediaType === "image" ? "imageUrl" : `${mediaType}Url`;
      setForm((current) => ({ ...current, [field]: result.asset.secureUrl }));
      setMessage(`${mediaType[0].toUpperCase()}${mediaType.slice(1)} uploaded. Save the category to keep it.`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setUploading("");
    }
  }

  async function addStandardCategories() {
    setBusy(true);
    setMessage("Translating and adding the 18 LifeAtlas categories…");
    try {
      const response = await fetch("/api/categories/seed", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not add standard categories.");
      setMessage(`Added ${result.added} categories; updated ${result.updated}. Set an image URL for each category.`);
      await loadCategories();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveCategoryImage(category) {
    const imageUrl = (imageDrafts[category._id] || "").trim();
    if (!imageUrl) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/categories/${category._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: category.name,
          group: category.group || "main",
          imageUrl,
          audioUrl: category.audioUrl || "",
          videoUrl: category.videoUrl || "",
          imageSourceUrl: category.imageSourceUrl || "",
          imageCredit: category.imageCredit || "",
          imageLicense: category.imageLicense || "",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not save image URL.");
      setMessage(`Image saved for ${category.name?.en}.`);
      await loadCategories();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  function editCategory(category) {
    clearTimeout(translationTimer.current);
    translationController.current?.abort();
    setForm({
      name: { ...emptyCategory().name, ...(category.name || {}) },
      group: category.group || "main",
      imageUrl: category.imageUrl || "",
      audioUrl: category.audioUrl || "",
      videoUrl: category.videoUrl || "",
      imageSourceUrl: category.imageSourceUrl || "",
      imageCredit: category.imageCredit || "",
      imageLicense: category.imageLicense || "",
    });
    setEditingId(category._id);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteCategory(category) {
    if (!window.confirm(`Delete category “${category.name?.en || ""}”? Categories linked to species records cannot be deleted until those records are reassigned.`)) return;
    setMessage("");
    try {
      const response = await fetch(`/api/categories/${category._id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not delete category.");
      if (editingId === category._id) {
        setForm(emptyCategory());
        setEditingId(null);
      }
      setMessage("Category deleted.");
      await loadCategories();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function cancelEdit() {
    setForm(emptyCategory());
    setEditingId(null);
    setMessage("");
  }

  const visibleCategories = categories.filter((category) => {
    const matchesGroup = groupFilter === "all" || (category.group || "main") === groupFilter;
    const searchText = search.trim().toLowerCase();
    const matchesSearch = !searchText || Object.values(category.name || {}).some((name) => name?.toLowerCase().includes(searchText));
    return matchesGroup && matchesSearch;
  });

  return <div className="category-layout">
    <form className="panel category-form" onSubmit={saveCategory}>
      <h2 className="section-title">{editingId ? "Edit category" : "Add category"}</h2>
      <p className="muted">English name দিলে AI বাকি ভাষাগুলো পূরণ করবে। চাইলে অনুবাদ নিজে সম্পাদনা করুন।</p>
      <div className="field">
        <label htmlFor="category-group">Category group</label>
        <select id="category-group" value={form.group} onChange={(event) => setForm((current) => ({ ...current, group: event.target.value }))}>
          <option value="main">Main category</option>
          <option value="explore">Explore category</option>
        </select>
      </div>
      <div className="form-grid">
        {languageFields.map(([code, label]) => <div className="field" key={code}>
          <label htmlFor={`category-name-${code}`}>{label} *</label>
          <input id={`category-name-${code}`} required value={form.name[code] || ""}
            onChange={(event) => code === "en"
              ? changeEnglishName(event.target.value)
              : setForm((current) => ({ ...current, name: { ...current.name, [code]: event.target.value } }))} />
          {code === "en" && <button type="button" className="btn secondary translate-button" disabled={translationBusy || busy}
            onClick={() => translateCategoryName(form.name.en)}>{translationBusy ? "Translating…" : "Translate all languages"}</button>}
        </div>)}
      </div>
      {translationMessage && <div className="translation-status" role="status">{translationMessage}</div>}
      <div className="field">
        <label htmlFor="category-image">Category image URL *</label>
        <input id="category-image" type="url" required placeholder="Paste image link or choose a file below" value={form.imageUrl}
          onChange={(event) => setForm((current) => ({ ...current, imageUrl: event.target.value }))} />
        <label className="media-dropzone" htmlFor="category-image-file" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault(); uploadCategoryMedia(event.dataTransfer.files?.[0], "image");
        }}>
          <strong>Drop an image here or choose from device</strong>
          <input id="category-image-file" type="file" accept="image/*" disabled={Boolean(uploading)} onChange={(event) => {
            const file = event.target.files?.[0]; event.target.value = ""; uploadCategoryMedia(file, "image");
          }} />
        </label>
      </div>
      <div className="form-grid">
        <div className="field"><label htmlFor="category-audio">Category audio URL</label>
          <input id="category-audio" type="url" placeholder="Optional link, or choose/drop a file below" value={form.audioUrl} onChange={(event) => setForm((current) => ({ ...current, audioUrl: event.target.value }))} />
          <label className="media-dropzone" htmlFor="category-audio-file" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault(); uploadCategoryMedia(event.dataTransfer.files?.[0], "audio");
          }}>
            <strong>Drop audio here or choose from device</strong>
            <input id="category-audio-file" type="file" accept="audio/*" disabled={Boolean(uploading)} onChange={(event) => {
              const file = event.target.files?.[0]; event.target.value = ""; uploadCategoryMedia(file, "audio");
            }} />
          </label>
        </div>
        <div className="field"><label htmlFor="category-video">Category video URL</label>
          <input id="category-video" type="url" placeholder="Optional link, or choose/drop a file below" value={form.videoUrl} onChange={(event) => setForm((current) => ({ ...current, videoUrl: event.target.value }))} />
          <label className="media-dropzone" htmlFor="category-video-file" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault(); uploadCategoryMedia(event.dataTransfer.files?.[0], "video");
          }}>
            <strong>Drop a video here or choose from device</strong>
            <input id="category-video-file" type="file" accept="video/*" disabled={Boolean(uploading)} onChange={(event) => {
              const file = event.target.files?.[0]; event.target.value = ""; uploadCategoryMedia(file, "video");
            }} />
          </label>
        </div>
      </div>
      <div className="form-grid">
        <div className="field"><label htmlFor="category-image-source">Image source page</label>
          <input id="category-image-source" type="url" value={form.imageSourceUrl} onChange={(event) => setForm((current) => ({ ...current, imageSourceUrl: event.target.value }))} />
        </div>
        <div className="field"><label htmlFor="category-image-credit">Image credit</label>
          <input id="category-image-credit" value={form.imageCredit} onChange={(event) => setForm((current) => ({ ...current, imageCredit: event.target.value }))} />
        </div>
        <div className="field"><label htmlFor="category-image-license">Image license</label>
          <input id="category-image-license" value={form.imageLicense} onChange={(event) => setForm((current) => ({ ...current, imageLicense: event.target.value }))} />
        </div>
      </div>
      {form.imageUrl && <img className="category-image-preview" src={form.imageUrl} alt={`${form.name.en || "Category"} preview`} />}
      {form.audioUrl && <audio controls src={form.audioUrl} />}
      {form.videoUrl && <video controls className="category-image-preview" src={form.videoUrl} />}
      {message && <div className="notice" role="status">{message}</div>}
      <div className="actions">
        <button className="btn" disabled={busy || Boolean(uploading)}>{uploading ? `Uploading ${uploading}…` : busy ? "Saving…" : editingId ? "Update category" : "Save category"}</button>
        {editingId && <button type="button" className="btn secondary" onClick={cancelEdit}>Cancel</button>}
      </div>
    </form>

    <section className="panel">
      <div className="actions category-list-heading">
        <h2 className="section-title">Categories</h2>
        <button type="button" className="btn secondary" disabled={busy} onClick={addStandardCategories}>Add 18 LifeAtlas categories</button>
      </div>
      <p className="muted">This makes one AI translation request for the supplied category list. Add an image URL to each category after importing.</p>
      <div className="category-toolbar">
        <input aria-label="Search categories" placeholder="Search names in any language" value={search} onChange={(event) => setSearch(event.target.value)} />
        <select aria-label="Filter category group" value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>
          <option value="all">All groups ({categories.length})</option>
          <option value="main">Main ({categories.filter((category) => (category.group || "main") === "main").length})</option>
          <option value="explore">Explore ({categories.filter((category) => category.group === "explore").length})</option>
        </select>
      </div>
      {loading ? <p className="muted">Loading categories…</p> : categories.length === 0 ? <p className="muted">No categories yet.</p> :
        visibleCategories.length === 0 ? <p className="muted">No categories match this search.</p> :
        <div className="category-list">{visibleCategories.map((category) => <article className="category-card" key={category._id}>
          {category.imageUrl
            ? <img className="category-card-image" src={category.imageUrl} alt={category.name?.en || "Category"} />
            : <div className="category-card-image category-image-empty">No image</div>}
          <div className="category-card-copy">
            <strong>{category.name?.en}</strong>
            <span>{category.group === "explore" ? "Explore category" : "Main category"}</span>
            <span>{languageFields.slice(1).map(([code]) => category.name?.[code]).filter(Boolean).length}/7 translations</span>
          </div>
          <div className="actions">
            <button type="button" className="btn secondary" onClick={() => editCategory(category)}>Edit</button>
            <button type="button" className="btn danger" onClick={() => deleteCategory(category)}>Delete</button>
          </div>
          <div className="category-image-quick-edit">
            <input type="url" aria-label={`Image URL for ${category.name?.en}`} placeholder="Paste image URL" value={imageDrafts[category._id] || ""}
              onChange={(event) => setImageDrafts((current) => ({ ...current, [category._id]: event.target.value }))} />
            <button type="button" className="btn secondary" disabled={busy || !imageDrafts[category._id]} onClick={() => saveCategoryImage(category)}>Save image</button>
          </div>
        </article>)}</div>}
    </section>
  </div>;
}
