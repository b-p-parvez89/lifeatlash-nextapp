import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import Category from "@/models/Category";
import Species from "@/models/Species";
import { PublicPageFrame } from "@/components/PublicSite";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  await connectDB();
  const record = await Species.findOne({ "identity.slug": slug, "system.status": "published" }).lean();
  if (!record) return { title: "Species" };
  return {
    title: record.identity?.commonName || record.identity?.scientificName,
    description: record.identity?.shortDescription?.en || `Explore ${record.identity?.scientificName} on LifeAtlas.`,
  };
}

function Fact({ label, value }) {
  if (!value) return null;
  return <div className="public-fact"><dt>{label}</dt><dd>{Array.isArray(value) ? value.join(", ") : value}</dd></div>;
}

export default async function SpeciesDetailPage({ params }) {
  const { slug } = await params;
  await connectDB();
  const record = await Species.findOne({ "identity.slug": slug, "system.status": "published" }).lean();
  if (!record) notFound();
  const category = record.identity?.categoryId ? await Category.findById(record.identity.categoryId).lean() : null;
  const image = record.media?.coverImage?.secureUrl || record.media?.coverImage?.url || category?.imageUrl;
  const description = record.identity?.shortDescription || {};
  const taxonomy = record.taxonomy || {};
  const sources = record.verification?.sources || [];
  const media = record.media || {};
  const coverMediaUrl = media.coverImage?.secureUrl || media.coverImage?.url || "";
  const imageMedia = [...(media.images || []), ...(media.gallery || []), ...(media.habitatImages || []), ...(media.anatomyImages || []), ...(media.lifeStageImages || []), ...(media.externalMedia || [])]
    .filter((item) => item?.resourceType === "image" && (item.secureUrl || item.url))
    .filter((item) => (item.secureUrl || item.url) !== coverMediaUrl)
    .filter((item, index, list) => list.findIndex((candidate) => (candidate.secureUrl || candidate.url) === (item.secureUrl || item.url)) === index);
  const videoMedia = (media.videos || []).filter((item) => item?.secureUrl || item?.url);
  const audioMedia = (media.audios || []).filter((item) => item?.secureUrl || item?.url);

  return <PublicPageFrame>
    <main className="public-content">
      <Link className="public-back-link" href={category?.key ? `/categories/${category.key}` : "/"}>← {category?.name?.en || "Explore the atlas"}</Link>
      <article className="public-record">
        <header className="public-record-header">
          <div className="public-record-title">
            {category?.name?.en && <span className="public-card-tag plain-tag">{category.name.en}</span>}
            <h1>{record.identity?.commonName || record.identity?.commonNameBn || record.identity?.scientificName}</h1>
            {record.identity?.commonNameBn && <p className="public-bengali-name" lang="bn">{record.identity.commonNameBn}</p>}
            <p className="public-record-scientific"><i>{record.identity?.scientificName}</i></p>
          </div>
          {image && <div className="public-record-cover">
            <img className="public-record-image" src={image} alt={record.identity?.commonName || record.identity?.scientificName} />
            {(media.coverImage?.credit || media.coverImage?.license || media.coverImage?.sourceUrl) && <small>
              {[media.coverImage.credit, media.coverImage.license].filter(Boolean).join(" · ")} {media.coverImage.sourceUrl && <a href={media.coverImage.sourceUrl} target="_blank" rel="noreferrer">Photo source</a>}
            </small>}
          </div>}
        </header>

        {(description.en || description.bn) && <section className="public-record-section">
          <span className="public-eyebrow">Overview</span>
          {description.en && <p className="public-record-description">{description.en}</p>}
          {description.bn && <p className="public-record-description" lang="bn">{description.bn}</p>}
        </section>}

        <section className="public-record-section">
          <span className="public-eyebrow">Classification</span>
          <dl className="public-facts-grid">
            <Fact label="Kingdom" value={taxonomy.kingdom || record.identity?.kingdom} />
            <Fact label="Phylum" value={taxonomy.phylum} />
            <Fact label="Class" value={taxonomy.class} />
            <Fact label="Order" value={taxonomy.order} />
            <Fact label="Family" value={taxonomy.family} />
            <Fact label="Genus" value={taxonomy.genus} />
            <Fact label="Species" value={taxonomy.species} />
            <Fact label="Subspecies" value={taxonomy.subSpecies} />
          </dl>
        </section>

        {(imageMedia.length || videoMedia.length || audioMedia.length) > 0 && <section className="public-record-section">
          <span className="public-eyebrow">Photos, audio and video</span>
          {imageMedia.length > 0 && <div className="public-media-grid">{imageMedia.map((item, index) => <figure className="public-media-card" key={`${item.secureUrl || item.url}-${index}`}>
            <img src={item.secureUrl || item.url} alt={item.altText || item.title || record.identity?.commonName || "Species photo"} />
            {(item.credit || item.license || item.sourceUrl) && <figcaption>
              {item.credit && <span>{item.credit}</span>}
              {item.license && <span>{item.license}</span>}
              {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">Source</a>}
            </figcaption>}
          </figure>)}</div>}
          {videoMedia.length > 0 && <div className="public-media-grid">{videoMedia.map((item, index) => <figure className="public-media-card" key={`${item.secureUrl || item.url}-${index}`}>
            <video controls preload="metadata" poster={item.thumbnailUrl || undefined} src={item.secureUrl || item.url} />
            {(item.credit || item.license || item.sourceUrl) && <figcaption>
              {item.credit && <span>{item.credit}</span>}
              {item.license && <span>{item.license}</span>}
              {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">Source</a>}
            </figcaption>}
          </figure>)}</div>}
          {audioMedia.map((item, index) => <figure className="public-audio-card" key={`${item.secureUrl || item.url}-${index}`}>
            <figcaption>{item.title || item.description || "Species audio"}</figcaption>
            <audio controls preload="metadata" src={item.secureUrl || item.url} />
            {(item.credit || item.license || item.sourceUrl) && <small>{[item.credit, item.license].filter(Boolean).join(" · ")} {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">Source</a>}</small>}
          </figure>)}
        </section>}

        {record.habitat && <section className="public-record-section">
          <span className="public-eyebrow">Habitat and range</span>
          <dl className="public-facts-grid">
            <Fact label="Native regions" value={record.habitat.nativeRegions} />
            <Fact label="Native countries" value={record.habitat.nativeCountries} />
            <Fact label="Distribution" value={record.habitat.distributionCountries} />
          </dl>
        </section>}

        {record.ecology?.conservationStatus && <section className="public-record-section">
          <span className="public-eyebrow">Conservation</span>
          <p className="public-status-pill">{record.ecology.conservationStatus}</p>
          {record.ecology.conservationAuthority && <p className="public-source-note">Source: {record.ecology.conservationAuthority}</p>}
        </section>}

        {sources.length > 0 && <section className="public-record-section">
          <span className="public-eyebrow">Sources</span>
          <ul className="public-sources">{sources.map((source, index) => <li key={`${source.url}-${index}`}>
            <a href={source.url} target="_blank" rel="noreferrer">{source.title || source.url}</a>
            {source.author && <span> — {source.author}</span>}
            {source.notes && <p>{source.notes}</p>}
          </li>)}</ul>
        </section>}
      </article>
    </main>
  </PublicPageFrame>;
}
