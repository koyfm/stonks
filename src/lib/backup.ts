export interface BackupSummary {
	appVersion?: string;
	schema: string;
	exportedAt: Date;
	users?: number;
	markets?: number;
}

export interface ReplaceRequest {
	title: string;
	formId: string;
	summary: BackupSummary | null;
}

export type SchemaStatus = 'current' | 'older' | 'newer';

export function schemaStatus(schema: string, schemas: string[]): SchemaStatus {
	const index = schemas.indexOf(schema);
	if (index === -1) return 'newer';
	return index === schemas.length - 1 ? 'current' : 'older';
}

async function readJson(file: File) {
	const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
	let stream = file.stream();
	if (head[0] === 0x1f && head[1] === 0x8b)
		stream = stream.pipeThrough(new DecompressionStream('gzip'));
	return JSON.parse(await new Response(stream).text()) as unknown;
}

export async function readSummary(file: File): Promise<BackupSummary | null> {
	try {
		const json = (await readJson(file)) as {
			meta?: { format?: string; appVersion?: string; schema?: string; exportedAt?: string };
			data?: { user?: unknown[]; market?: unknown[] };
		};
		const { meta, data } = json;
		if (meta?.format !== 'stonks-backup' || !meta.schema || !meta.exportedAt) return null;
		return {
			appVersion: meta.appVersion,
			schema: meta.schema,
			exportedAt: new Date(meta.exportedAt),
			users: data?.user?.length,
			markets: data?.market?.length
		};
	} catch {
		return null;
	}
}
