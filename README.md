# LifeAtlas — Global Biodiversity Admin

A Next.js App Router + JavaScript starter for a worldwide biodiversity and nature knowledge platform.

## Organism groups
Plants, animals, mammals, birds, reptiles, amphibians, fish, insects, arachnids, crustaceans, molluscs, fungi, algae, bacteria, archaea, protists and other life forms.

## Included
- Admin login and dashboard
- Species / organism record management
- Universal Species Mongoose model with 16 structured groups
- Add/edit records with a complete JSON editor
- MongoDB CRUD APIs at `/api/species`
- Cloudinary media metadata fields
- Multilingual description fields
- Search by common name, Bangla name, scientific name and record ID

## Run
1. Copy `.env.example` to `.env.local`.
2. Set MongoDB Atlas credentials and admin login.
3. Run `npm install` then `npm run dev`.
4. Open `http://localhost:3000/login`.

## Notes
- This is an admin/backend starter, not a complete public mobile/web consumer app.
- The universal model supports common organism data and domain-specific details through structured shared fields and `customFields`. For very large production deployments, split high-volume subdomains into dedicated collections and use referenced translation/media collections.
- Mineral, rock, fossil and ecosystem catalogues are not biological species. They should be modelled as separate `NatureEntity` types/collections rather than forcing them into the biological Species taxonomy.
- Cloudinary signed upload endpoints, production RBAC, audit logs, CSRF protection, rate limiting, schema validation and tests remain to be implemented before public production deployment.
- Use reviewed scientific sources for taxonomy, conservation, toxicity and health-related claims. Unknown values must remain unknown.
