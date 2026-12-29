import { describe, expect, it } from 'vitest';
import {
	dataKindOptions,
	frameworkOptions,
	layoutOptions,
	motionOptions,
	specSchema,
	styleOptions,
	stylingOptions
} from './spec';

// Loosely typed inputs let tests feed both valid and invalid shapes to the
// schema without fighting the types under test.
interface RawPage {
	title: string;
	content: string;
	[key: string]: unknown;
}

interface RawData {
	kind: string;
	description?: string;
	supabaseUrl?: string;
	supabaseKey?: string;
	[key: string]: unknown;
}

interface RawSpec {
	brief: {
		siteName: string;
		purpose: string;
		audience: string;
		pages: RawPage[];
		[key: string]: unknown;
	};
	framework: string;
	styling: string;
	data: RawData;
	style: string;
	layout: string;
	motion: string;
	[key: string]: unknown;
}

/** A minimal, valid spec that individual tests mutate. */
function baseSpec(): RawSpec {
	return {
		brief: {
			siteName: 'Acme',
			purpose: 'A short purpose statement.',
			audience: 'Developers',
			pages: [{ title: 'Home', content: 'Hello' }]
		},
		framework: 'html',
		styling: 'css',
		data: { kind: 'none' },
		style: 'modern',
		layout: 'single-page',
		motion: 'none'
	};
}

/** Deep-clone the base spec, apply a mutation, then parse. */
function parse(patch: (spec: RawSpec) => void) {
	const spec = baseSpec();
	patch(spec);
	return specSchema.safeParse(spec);
}

function pages(count: number): RawPage[] {
	return Array.from({ length: count }, () => ({ title: 'Page', content: '' }));
}

function slugs(result: ReturnType<typeof specSchema.safeParse>): string[] {
	if (!result.success) throw new Error('expected a valid spec');
	return result.data.brief.pages.map((page) => page.slug);
}

describe('valid spec', () => {
	it('parses a minimal spec and derives a slug for the first page', () => {
		const result = specSchema.safeParse(baseSpec());
		expect(result.success).toBe(true);
		expect(slugs(result)).toEqual(['home']);
	});

	it('trims whitespace from every string', () => {
		const result = parse((spec) => {
			spec.brief.siteName = '  Acme  ';
			spec.brief.purpose = '   A short purpose statement.   ';
			spec.brief.audience = '  Developers  ';
			spec.brief.pages[0].title = '  Home  ';
			spec.brief.pages[0].content = '  Hello  ';
		});
		expect(result.success).toBe(true);
		if (!result.success) return;
		expect(result.data.brief.siteName).toBe('Acme');
		expect(result.data.brief.pages[0].content).toBe('Hello');
	});
});

describe('unknown fields are rejected', () => {
	it('rejects an unknown top-level field', () => {
		expect(parse((spec) => (spec.extra = true)).success).toBe(false);
	});

	it('rejects an unknown field in brief, page and data', () => {
		expect(parse((spec) => (spec.brief.extra = true)).success).toBe(false);
		expect(parse((spec) => (spec.brief.pages[0].extra = true)).success).toBe(false);
		expect(parse((spec) => (spec.data.extra = true)).success).toBe(false);
	});
});

describe('brief limits', () => {
	it('siteName is 1-60 characters', () => {
		expect(parse((s) => (s.brief.siteName = '')).success).toBe(false);
		expect(parse((s) => (s.brief.siteName = '   ')).success).toBe(false);
		expect(parse((s) => (s.brief.siteName = 'a')).success).toBe(true);
		expect(parse((s) => (s.brief.siteName = 'a'.repeat(60))).success).toBe(true);
		expect(parse((s) => (s.brief.siteName = 'a'.repeat(61))).success).toBe(false);
	});

	it('purpose is 10-300 characters', () => {
		expect(parse((s) => (s.brief.purpose = 'a'.repeat(9))).success).toBe(false);
		expect(parse((s) => (s.brief.purpose = 'a'.repeat(10))).success).toBe(true);
		expect(parse((s) => (s.brief.purpose = 'a'.repeat(300))).success).toBe(true);
		expect(parse((s) => (s.brief.purpose = 'a'.repeat(301))).success).toBe(false);
	});

	it('audience is 3-200 characters', () => {
		expect(parse((s) => (s.brief.audience = 'a'.repeat(2))).success).toBe(false);
		expect(parse((s) => (s.brief.audience = 'a'.repeat(3))).success).toBe(true);
		expect(parse((s) => (s.brief.audience = 'a'.repeat(200))).success).toBe(true);
		expect(parse((s) => (s.brief.audience = 'a'.repeat(201))).success).toBe(false);
	});

	it('has 1-8 pages', () => {
		expect(parse((s) => (s.brief.pages = [])).success).toBe(false);
		expect(parse((s) => (s.brief.pages = pages(1))).success).toBe(true);
		expect(parse((s) => (s.brief.pages = pages(8))).success).toBe(true);
		expect(parse((s) => (s.brief.pages = pages(9))).success).toBe(false);
	});

	it('page title is 1-40 characters after trimming', () => {
		expect(parse((s) => (s.brief.pages[0].title = '')).success).toBe(false);
		expect(parse((s) => (s.brief.pages[0].title = '   ')).success).toBe(false);
		expect(parse((s) => (s.brief.pages[0].title = 'a'.repeat(40))).success).toBe(true);
		expect(parse((s) => (s.brief.pages[0].title = 'a'.repeat(41))).success).toBe(false);
	});

	it('page content is 0-4000 characters', () => {
		expect(parse((s) => (s.brief.pages[0].content = '')).success).toBe(true);
		expect(parse((s) => (s.brief.pages[0].content = 'a'.repeat(4000))).success).toBe(true);
		expect(parse((s) => (s.brief.pages[0].content = 'a'.repeat(4001))).success).toBe(false);
	});
});

describe('slug derivation', () => {
	it('lowercases and hyphenates titles', () => {
		const result = parse((s) => {
			s.brief.pages = [
				{ title: 'Home', content: '' },
				{ title: 'About Us', content: '' },
				{ title: ' Pricing & Plans ', content: '' }
			];
		});
		expect(slugs(result)).toEqual(['home', 'about-us', 'pricing-plans']);
	});

	it('always uses "home" for the first page', () => {
		expect(slugs(parse((s) => (s.brief.pages = [{ title: 'Welcome', content: '' }])))).toEqual([
			'home'
		]);
	});

	it('keeps duplicate titles unique', () => {
		const result = parse((s) => {
			s.brief.pages = [
				{ title: 'Home', content: '' },
				{ title: 'Home', content: '' },
				{ title: 'Home', content: '' }
			];
		});
		expect(slugs(result)).toEqual(['home', 'home-2', 'home-3']);
	});

	it('falls back to "page" for titles with no Latin letters and stays unique', () => {
		const result = parse((s) => {
			s.brief.pages = [
				{ title: '你好', content: '' },
				{ title: '世界', content: '' },
				{ title: '———', content: '' }
			];
		});
		expect(slugs(result)).toEqual(['home', 'page', 'page-2']);
	});

	it('produces slugs that are safe file names', () => {
		const result = parse((s) => {
			s.brief.pages = [
				{ title: '!!!', content: '' },
				{ title: 'Café Déjà Vu', content: '' },
				{ title: '  Spaced  Out  ', content: '' }
			];
		});
		for (const slug of slugs(result)) {
			expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
		}
	});
});

describe('fixed choices', () => {
	it('accepts only the listed frameworks', () => {
		for (const value of frameworkOptions) {
			expect(parse((s) => (s.framework = value)).success).toBe(true);
		}
		expect(parse((s) => (s.framework = 'vue')).success).toBe(false);
	});

	it('accepts only the listed styling options', () => {
		for (const value of stylingOptions) {
			expect(parse((s) => (s.styling = value)).success).toBe(true);
		}
		expect(parse((s) => (s.styling = 'scss')).success).toBe(false);
	});

	it('accepts only the listed styles', () => {
		for (const value of styleOptions) {
			expect(parse((s) => (s.style = value)).success).toBe(true);
		}
		expect(parse((s) => (s.style = 'brutalist')).success).toBe(false);
	});

	it('accepts only the listed layouts', () => {
		for (const value of layoutOptions) {
			expect(parse((s) => (s.layout = value)).success).toBe(true);
		}
		expect(parse((s) => (s.layout = 'single')).success).toBe(false);
	});

	it('accepts only the listed motions', () => {
		for (const value of motionOptions) {
			expect(parse((s) => (s.motion = value)).success).toBe(true);
		}
		expect(parse((s) => (s.motion = 'fast')).success).toBe(false);
	});
});

describe('data: none', () => {
	it('accepts no extra fields', () => {
		expect(parse((s) => (s.data = { kind: 'none' })).success).toBe(true);
	});

	it('rejects supabase fields', () => {
		expect(
			parse((s) => (s.data = { kind: 'none', supabaseUrl: 'https://x.supabase.co' })).success
		).toBe(false);
		expect(
			parse((s) => (s.data = { kind: 'none', supabaseKey: 'sb_publishable_abc123' })).success
		).toBe(false);
	});
});

describe('data: indexeddb', () => {
	it('requires a description of 10-1000 characters', () => {
		expect(parse((s) => (s.data = { kind: 'indexeddb' })).success).toBe(false);
		expect(
			parse((s) => (s.data = { kind: 'indexeddb', description: 'a'.repeat(9) })).success
		).toBe(false);
		expect(
			parse((s) => (s.data = { kind: 'indexeddb', description: 'a'.repeat(10) })).success
		).toBe(true);
		expect(
			parse((s) => (s.data = { kind: 'indexeddb', description: 'a'.repeat(1000) })).success
		).toBe(true);
		expect(
			parse((s) => (s.data = { kind: 'indexeddb', description: 'a'.repeat(1001) })).success
		).toBe(false);
	});

	it('rejects supabase fields', () => {
		expect(
			parse(
				(s) =>
					(s.data = {
						kind: 'indexeddb',
						description: 'Store a short to-do list.',
						supabaseUrl: 'https://x.supabase.co'
					})
			).success
		).toBe(false);
	});
});

describe('data: supabase', () => {
	const key = 'sb_publishable_abcdefghijklmnop';
	const description = 'Store something useful.';
	const supabaseUrl = 'https://abcdefghijklmnop.supabase.co';

	function supabase(extra: Partial<RawData>) {
		return parse((s) => (s.data = { kind: 'supabase', ...extra }));
	}

	it('accepts a valid project URL and publishable key', () => {
		expect(supabase({ description, supabaseUrl, supabaseKey: key }).success).toBe(true);
	});

	it('requires the description, the URL and the key', () => {
		expect(supabase({ supabaseUrl, supabaseKey: key }).success).toBe(false);
		expect(supabase({ supabaseKey: key }).success).toBe(false);
		expect(supabase({ description }).success).toBe(false);
	});

	it('rejects a URL that is not a bare https project URL', () => {
		for (const bad of [
			'http://abc.supabase.co',
			'https://abc.supabase.co.evil.com',
			'https://user:pass@abc.supabase.co',
			'https://abc.supabase.co/path',
			'https://abc.supabase.co?x=1',
			'https://notsupabase.co',
			'ftp://abc.supabase.co'
		]) {
			expect(supabase({ description, supabaseUrl: bad, supabaseKey: key }).success).toBe(false);
		}
	});

	it('rejects secret keys, legacy keys and keys without the publishable prefix', () => {
		for (const bad of [
			'sb_secret_abcdefghijklmnop',
			'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.signature',
			'sb_publishable_',
			'publishable_abc',
			''
		]) {
			expect(supabase({ description, supabaseUrl, supabaseKey: bad }).success).toBe(false);
		}
	});
});

describe('dropdown options come from the schema', () => {
	it('matches the enum values', () => {
		expect(frameworkOptions).toEqual(['html', 'astro', 'sveltekit']);
		expect(stylingOptions).toEqual(['tailwind', 'css']);
		expect(dataKindOptions).toEqual(['none', 'indexeddb', 'supabase']);
		expect(styleOptions).toEqual(['modern', 'progressive', 'cyberpunk', 'high-tech', 'classic']);
		expect(layoutOptions).toEqual(['single-page', 'multi-page']);
		expect(motionOptions).toEqual(['none', 'subtle', 'rich']);
	});
});
