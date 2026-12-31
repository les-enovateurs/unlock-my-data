#!/usr/bin/env node

const fs = require('fs').promises;
const path = require('path');

// Chemins vers les dossiers de données
const MANUAL_DIR = './public/data/manual';
const COMPARE_DIR = './public/data/compare';
const SERVICES_FILE = './public/data/services.json';
const SERVICES_DRAFT_FILE = './public/data/services-draft.json';
const REVIEWS_FILE = './public/data/reviews.json';
const REVIEWS_HISTORY_FILE = './public/data/reviews-history.json';
const INCOMPLETE_FILE = './public/data/incomplete.json';
const SLUGS_FILE = path.join(MANUAL_DIR, 'slugs.json');

/**
 * Lit et parse un fichier JSON
 */
async function readJsonFile(filePath) {
    try {
        const content = await fs.readFile(filePath, 'utf8');
        return JSON.parse(content);
    } catch (error) {
        console.warn(`Erreur lecture ${filePath}:`, error.message);
        return null;
    }
}

/**
 * Lit tous les fichiers JSON d'un dossier
 */
async function readJsonFilesFromDir(dirPath, includeDrafts = false) {
    try {
        const files = await fs.readdir(dirPath);
        const jsonFiles = files.filter(file => file.endsWith('.json') && file !== 'slugs.json');

        const data = {};
        for (const file of jsonFiles) {
            const slug = path.basename(file, '.json');
            const filePath = path.join(dirPath, file);
            const content = await readJsonFile(filePath);
            
            const isDraft = content && (content.status === 'draft' || content.status === 'changes_requested');
            
            if (content && (includeDrafts || !isDraft)) {
                data[slug] = content;
            }
        }
        return data;
    } catch (error) {
        console.warn(`Erreur lecture dossier ${dirPath}:`, error.message);
        return {};
    }
}

/**
 * Génère reviews.json avec les services en draft ou changes_requested
 */
async function generateReviewsFile() {
    try {
        const files = await fs.readdir(MANUAL_DIR);
        const jsonFiles = files.filter(file => file.endsWith('.json') && file !== 'slugs.json');

        const reviews = [];
        for (const file of jsonFiles) {
            const slug = path.basename(file, '.json');
            const filePath = path.join(MANUAL_DIR, file);
            const content = await readJsonFile(filePath);

            // Only include draft and changes_requested services
            if (content && (content.status === 'draft' || content.status === 'changes_requested')) {
                reviews.push({
                    slug,
                    name: content.name || 'Unknown',
                    logo: content.logo || null,
                    status: content.status,
                    created_at: content.created_at,
                    created_by: content.created_by,
                    review: content.review || [],
                });
            }
        }

        // Sort by created_at descending (newest first)
        reviews.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        await fs.mkdir(path.dirname(REVIEWS_FILE), { recursive: true });
        await fs.writeFile(REVIEWS_FILE, JSON.stringify(reviews, null, 2), 'utf8');
        console.log(`✅ reviews.json mis à jour avec ${reviews.length} service(s) en attente`);
    } catch (error) {
        console.warn('⚠️ Impossible de générer reviews.json:', error.message);
    }
}

/**
 * Génère reviews-history.json : les fiches publiées qui portent un historique
 * de relecture. Fichier séparé de reviews.json pour garder la file de
 * modération légère (reviews.json est aussi chargé par le formulaire).
 */
async function generateReviewsHistoryFile() {
    try {
        const files = await fs.readdir(MANUAL_DIR);
        const jsonFiles = files.filter(file => file.endsWith('.json') && file !== 'slugs.json');

        const history = [];
        for (const file of jsonFiles) {
            const slug = path.basename(file, '.json');
            const content = await readJsonFile(path.join(MANUAL_DIR, file));
            if (!content) continue;

            const isDraft = content.status === 'draft' || content.status === 'changes_requested';
            const review = Array.isArray(content.review) ? content.review : [];
            if (isDraft || review.length === 0) continue;

            history.push({
                slug,
                name: content.name || 'Unknown',
                logo: content.logo || null,
                status: 'published',
                created_at: content.created_at,
                created_by: content.created_by,
                updated_at: content.updated_at,
                updated_by: content.updated_by,
                review,
            });
        }

        history.sort((a, b) => new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime());

        await fs.mkdir(path.dirname(REVIEWS_HISTORY_FILE), { recursive: true });
        await fs.writeFile(REVIEWS_HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
        console.log(`✅ reviews-history.json mis à jour avec ${history.length} fiche(s) publiée(s) commentée(s)`);
    } catch (error) {
        console.warn('⚠️ Impossible de générer reviews-history.json:', error.message);
    }
}

/**
 * Transforme les données du format manual/compare vers services.json
 */
function transformToServiceFormat(slug, manualData, compareData) {
    // Données de base depuis manual (prioritaire)
    const baseData = manualData || {};

    // Complément depuis compare si disponible
    const additional = compareData || {};

    // Mode : 1 si données manuelles existent, sinon 0
    const mode = manualData ? 1 : 0;

    return {
        mode,
        slug,
        name: baseData.name || additional.name || slug,
        logo: baseData.logo || additional.logo || '',
        easy_access_data: baseData.easy_access_data || additional.easy_access_data || '',
        contacts: baseData.contacts || [],
        recipient_address: baseData.recipient_address || additional.address_export || null,
        how_to_export: baseData.how_to_export || additional.response_format_fr || '',
        need_id_card: baseData.need_id_card || null,
        data_access_via_postal: baseData.data_access_via_postal || null,
        data_access_via_form: baseData.data_access_via_form || null,
        data_access_via_email: baseData.data_access_via_email || null,
        url_export: baseData.url_export_fr || '',
        last_update_breach: baseData.last_update_breach || null,
        country_code: baseData.country_code || additional.country_code || '',
        // Same rule as reportFor (lib/playstore.ts): a report of another package does not count.
        exodus: Boolean(baseData.playstore?.id && additional.handle === baseData.playstore.id),
        // Omitted when unknown. Read by hooks/useRiskData.ts.
        sanctioned_by_cnil: baseData.sanctioned_by_cnil,
        outside_eu_storage: baseData.outside_eu_storage,
        better_alternative: baseData.better_alternative || false,
        better_alternative_explanation_fr: baseData.better_alternative_explanation_fr || '',
        better_alternative_explanation_en: baseData.better_alternative_explanation_en || '',
        alternatives: baseData.alternatives || []
    };
}

/**
 * Génère un fichier de services à partir des données
 */
async function generateServicesFile(filePath, manualData, compareData) {
    // Récupération de tous les slugs uniques
    const allSlugs = new Set([
        ...Object.keys(manualData),
        ...Object.keys(compareData)
    ]);

    const services = [];
    for (const slug of allSlugs) {
        const service = transformToServiceFormat(
            slug,
            manualData[slug],
            compareData[slug]
        );
        if (service.logo && service.logo !== '') {
            services.push(service);
        }
    }

    // Tri par nom pour un ordre cohérent
    services.sort((a, b) => a.name.localeCompare(b.name));

    // Écriture du fichier
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(services, null, 2), 'utf8');
    return services;
}

/**
 * Génère incomplete.json : les fiches fusionnées que generateServicesFile écarte
 * faute de logo. Sans cette liste, personne ne les voit sur le site (#867).
 */
async function generateIncompleteFile(manualData, services) {
    const shown = new Set(services.map(s => s.slug));
    const incomplete = Object.entries(manualData)
        .filter(([slug]) => !shown.has(slug))
        .map(([slug, { name }]) => ({ slug, name: name || slug }))
        .sort((a, b) => a.name.localeCompare(b.name));

    await fs.writeFile(INCOMPLETE_FILE, JSON.stringify(incomplete, null, 2), 'utf8');
    console.log(`✅ incomplete.json mis à jour avec ${incomplete.length} fiche(s) à compléter`);
}

/**
 * Fonction principale
 */
async function updateServices() {
    console.log('🔄 Mise à jour des fichiers de services...');

    try {
        // Lecture des données depuis tous les dossiers
        console.log('📖 Lecture des données...');
        
        // 1. Données publiées uniquement
        const [manualData, compareData] = await Promise.all([
            readJsonFilesFromDir(MANUAL_DIR, false),
            readJsonFilesFromDir(COMPARE_DIR, false)
        ]);

        // 2. Toutes les données (incluant les brouillons)
        const [manualDataAll, compareDataAll] = await Promise.all([
            readJsonFilesFromDir(MANUAL_DIR, true),
            readJsonFilesFromDir(COMPARE_DIR, true)
        ]);

        // Génération de services.json (uniquement publiés)
        console.log('💾 Écriture du fichier services.json...');
        const services = await generateServicesFile(SERVICES_FILE, manualData, compareData);
        console.log(`✅ services.json mis à jour avec ${services.length} services`);

        await generateIncompleteFile(manualData, services);

        // Génération de services-draft.json (tous les services)
        console.log('💾 Écriture du fichier services-draft.json...');
        const draftServices = await generateServicesFile(SERVICES_DRAFT_FILE, manualDataAll, compareDataAll);
        console.log(`✅ services-draft.json mis à jour avec ${draftServices.length} services`);

        // Génération du fichier reviews.json
        console.log('💾 Génération du fichier reviews.json...');
        await generateReviewsFile();

        // Génération de l'historique de relecture des fiches publiées
        console.log('💾 Génération du fichier reviews-history.json...');
        await generateReviewsHistoryFile();

        // Mise à jour du fichier slugs.json dans public/data/manual
        try {
            const manualSlugs = Object.keys(manualDataAll).sort();
            const slugsArray = manualSlugs.map(s => ({ slug: s }));
            await fs.mkdir(path.dirname(SLUGS_FILE), { recursive: true });
            await fs.writeFile(SLUGS_FILE, JSON.stringify(slugsArray, null, 2), 'utf8');
            console.log(`✅ ${path.relative('.', SLUGS_FILE)} mis à jour avec ${slugsArray.length} slugs`);
        } catch (e) {
            console.warn('⚠️ Impossible de mettre à jour slugs.json:', e.message);
        }

        // Affichage des statistiques (basé sur services-draft.json qui contient tout)
        const stats = {
            total: draftServices.length,
            withManual: draftServices.filter(s => s.mode === 1).length,
            published: services.length
        };

        console.log(`📈 Statistiques:
  - Total (avec brouillons): ${stats.total}
  - Publiés: ${stats.published}
  - Avec données manuelles: ${stats.withManual}`);

        console.log('✨ Mise à jour terminée avec succès');

    } catch (error) {
        console.error('❌ Erreur lors de la mise à jour:', error);
        process.exit(1);
    }
}

// Exécution si appelé directement
if (require.main === module) {
    updateServices();
}

module.exports = { updateServices };
