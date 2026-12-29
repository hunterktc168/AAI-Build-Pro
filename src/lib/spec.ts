import { z } from 'zod';

/**
 * The wizard spec. One zod schema is the single source of truth for
 * validation, the TypeScript types and the dropdown options the UI renders.
 */

// --- Fixed choices. Each list is written once here and is reused by the
// schema, the exported dropdown options and the inferred types. ---
const frameworkSchema = z.enum(['html', 'astro', 'sveltekit']);
const stylingSchema = z.enum(['tailwind', 'css']);
const dataKindSchema = z.enum(['none', 'indexeddb', 'supabase']);
const styleSchema = z.enum(['modern', 'progressive', 'cyberpunk', 'high-tech', 'classic']);
const layoutSchema = z.enum(['single-page', 'multi-page']);
const motionSchema = z.enum(['none', 'subtle', 'rich']);

/** A trimmed string with a length range. */
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

// --- Pages ---
const pageSchema = z.strictObject({
	title: text(1, 40),
	content: z.string().trim().max(4000)
});

/** Turn a page title into a lowercase slug that is safe as a file name. */
function toSlug(title: string): string {
	return title
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** Give every page a unique slug. The first page is always "home". */
function assignSlugs(pages: z.infer<typeof pageSchema>[]) {
	const used = new Set<string>();
	return pages.map((page, index) => {
		const base = index === 0 ? 'home' : toSlug(page.title) || 'page';
		let slug = base;
		for (let n = 2; used.has(slug); n += 1) {
			slug = `${base}-${n}`;
		}
		used.add(slug);
		return { ...page, slug };
	});
}

const pagesSchema = z.array(pageSchema).min(1).max(8).transform(assignSlugs);

const briefSchema = z.strictObject({
	siteName: text(1, 60),
	purpose: text(10, 300),
	audience: text(3, 200),
	pages: pagesSchema
});

// --- Data ---
const supabaseHost = /^[a-z0-9-]+\.supabase\.co$/;

/** Accept only a bare https project URL: no credentials, port, path or query. */
function isValidSupabaseUrl(value: string): boolean {
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return false;
	}
	return (
		url.protocol === 'https:' &&
		url.username === '' &&
		url.password === '' &&
		url.port === '' &&
		(url.pathname === '' || url.pathname === '/') &&
		url.search === '' &&
		url.hash === '' &&
		supabaseHost.test(url.hostname)
	);
}

const supabaseKeySchema = z
	.string()
	.trim()
	.regex(/^sb_publishable_\S+$/, 'Must be a Supabase publishable key.');

const dataSchema = z
	.strictObject({
		kind: dataKindSchema,
		description: z.string().trim().max(1000).optional(),
		supabaseUrl: z.string().trim().optional(),
		supabaseKey: supabaseKeySchema.optional()
	})
	.superRefine((data, ctx) => {
		const { kind } = data;

		if (kind !== 'supabase') {
			if (data.supabaseUrl !== undefined) {
				ctx.addIssue({
					code: 'custom',
					path: ['supabaseUrl'],
					message: 'Only allowed when the data kind is "supabase".'
				});
			}
			if (data.supabaseKey !== undefined) {
				ctx.addIssue({
					code: 'custom',
					path: ['supabaseKey'],
					message: 'Only allowed when the data kind is "supabase".'
				});
			}
		}

		if (kind !== 'none' && (data.description === undefined || data.description.length < 10)) {
			ctx.addIssue({
				code: 'custom',
				path: ['description'],
				message: 'Describe what to store (10-1000 characters).'
			});
		}

		if (kind === 'supabase') {
			if (data.supabaseUrl === undefined) {
				ctx.addIssue({
					code: 'custom',
					path: ['supabaseUrl'],
					message: 'A Supabase project URL is required.'
				});
			} else if (!isValidSupabaseUrl(data.supabaseUrl)) {
				ctx.addIssue({
					code: 'custom',
					path: ['supabaseUrl'],
					message: 'Enter the project URL, e.g. https://<project>.supabase.co.'
				});
			}
			if (data.supabaseKey === undefined) {
				ctx.addIssue({
					code: 'custom',
					path: ['supabaseKey'],
					message: 'A Supabase publishable key is required.'
				});
			}
		}
	});

// --- Spec ---
export const specSchema = z.strictObject({
	brief: briefSchema,
	framework: frameworkSchema,
	styling: stylingSchema,
	data: dataSchema,
	style: styleSchema,
	layout: layoutSchema,
	motion: motionSchema
});

export type Spec = z.infer<typeof specSchema>;
export type SpecPage = Spec['brief']['pages'][number];

// Dropdown options, derived from the schema so they cannot drift.
export const frameworkOptions = frameworkSchema.options;
export const stylingOptions = stylingSchema.options;
export const dataKindOptions = dataKindSchema.options;
export const styleOptions = styleSchema.options;
export const layoutOptions = layoutSchema.options;
export const motionOptions = motionSchema.options;
